import express from "express";
import mongoose from "mongoose";
import multer from "multer";
import { Candidate } from "../models/Candidate.js";

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 200 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ok = new Set(["video/webm", "video/mp4", "video/ogg", "application/octet-stream"]);
    if (!ok.has(file.mimetype)) console.warn("Non-standard video mimetype:", file.mimetype);
    cb(null, true);
  }
});

// POST /api/media/:id/video
router.post("/:id/video", upload.single("video"), async (req, res) => {
  try {
    const { id } = req.params;
    const durationSec = Number(req.body.durationSec || 0);

    if (!req.file) return res.status(400).json({ message: "Video file required" });
    if (!durationSec || durationSec > 90) return res.status(400).json({ message: "Video exceeds 90 seconds limit" });

    const candidate = await Candidate.findById(id);
    if (!candidate) return res.status(404).json({ message: "Candidate not found" });

    if (!mongoose.connection?.db) return res.status(500).json({ message: "Database not connected" });

    const bucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: "videos" });

    // delete previous if exists
    if (candidate.videoFileId) {
      try { await bucket.delete(new mongoose.Types.ObjectId(candidate.videoFileId)); } catch {}
    }

    const filename = `${id}_video.webm`;
    const contentType = req.file.mimetype || "video/webm";
    const uploadStream = bucket.openUploadStream(filename, { contentType, metadata: { candidateId: id, durationSec } });

    uploadStream.on("error", (err) => {
      console.error("GridFS upload error:", err);
      return res.status(500).json({ message: "Failed to store video" });
    });

    uploadStream.on("finish", async (file) => {
      candidate.videoFileId = file._id;
      candidate.videoDurationSec = durationSec;
      candidate.videoMime = contentType;
      await candidate.save();
      return res.status(201).json({ ok: true, fileId: file._id });
    });

    uploadStream.end(req.file.buffer);
  } catch (err) {
    console.error("Video upload failed:", err);
    return res.status(500).json({ message: err.message || "Unexpected error" });
  }
});

// GET /api/media/:id/video
router.get("/:id/video", async (req, res) => {
  try {
    const candidate = await Candidate.findById(req.params.id);
    if (!candidate || !candidate.videoFileId) return res.status(404).json({ message: "Video not found" });
    if (!mongoose.connection?.db) return res.status(500).json({ message: "Database not connected" });

    const bucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: "videos" });
    res.set("Content-Type", candidate.videoMime || "video/webm");
    bucket.openDownloadStream(new mongoose.Types.ObjectId(candidate.videoFileId)).pipe(res);
  } catch (err) {
    console.error("Video stream failed:", err);
    return res.status(500).json({ message: err.message || "Unexpected error" });
  }
});

export default router;
