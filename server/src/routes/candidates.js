import express from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import { Candidate } from "../models/Candidate.js";

const router = express.Router();

// ensure upload dir
const uploadDir = path.join(process.cwd(), "uploads", "resumes");
fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const unique = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, unique + path.extname(file.originalname));
  }
});

const upload = multer({
  storage,
  fileFilter: (_req, file, cb) => {
    if (file.mimetype !== "application/pdf") return cb(new Error("Only PDF files are allowed"), false);
    cb(null, true);
  },
  limits: { fileSize: 5 * 1024 * 1024 } // 5MB
});

// POST /api/candidates  (form + resume)
router.post("/", upload.single("resume"), async (req, res) => {
  try {
    const { firstName, lastName, positionAppliedFor, currentPosition, experienceYears } = req.body;
    if (!req.file) return res.status(400).json({ message: "Resume file required" });
    if (![firstName, lastName, positionAppliedFor, currentPosition, experienceYears].every(Boolean)) {
      return res.status(400).json({ message: "All fields are required" });
    }

    const candidate = new Candidate({
      firstName, lastName, positionAppliedFor, currentPosition,
      experienceYears: Number(experienceYears),
      resumePath: req.file.path,
      resumeFilename: req.file.filename
    });

    await candidate.save();
    res.json({ id: candidate._id });
  } catch (err) {
    res.status(500).json({ message: err.message || "Failed to save candidate" });
  }
});

// GET /api/candidates/:id
router.get("/:id", async (req, res) => {
  try {
    const c = await Candidate.findById(req.params.id);
    if (!c) return res.status(404).json({ message: "Candidate not found" });
    res.json(c);
  } catch (err) {
    res.status(500).json({ message: err.message || "Failed to fetch candidate" });
  }
});

// GET /api/candidates/:id/resume
router.get("/:id/resume", async (req, res) => {
  try {
    const c = await Candidate.findById(req.params.id);
    if (!c) return res.status(404).json({ message: "Candidate not found" });
    if (!fs.existsSync(c.resumePath)) return res.status(404).json({ message: "File not found" });
    res.download(c.resumePath, c.resumeFilename);
  } catch (err) {
    res.status(500).json({ message: err.message || "Failed to download resume" });
  }
});

export default router;
