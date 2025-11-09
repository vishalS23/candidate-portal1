import mongoose from "mongoose";

const candidateSchema = new mongoose.Schema({
  firstName: { type: String, required: true },
  lastName:  { type: String, required: true },
  positionAppliedFor: { type: String, required: true },
  currentPosition:    { type: String, required: true },
  experienceYears:    { type: Number, required: true },
  resumePath:     { type: String, required: true },
  resumeFilename: { type: String, required: true },
  videoFileId:    { type: mongoose.Schema.Types.ObjectId },
  videoDurationSec: { type: Number },
  videoMime: { type: String },
  createdAt: { type: Date, default: Date.now }
});

export const Candidate = mongoose.model("Candidate", candidateSchema);
