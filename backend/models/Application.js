import mongoose from "mongoose";

export const APPLICATION_STATUSES = [
  "Applied",
  "Screening",
  "Under Review",
  "Shortlisted",
  "Interview",
  "Selected",
  "Rejected",
  "Hired",
];

const noteSchema = new mongoose.Schema(
  {
    author: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    authorName: String,
    text: { type: String, required: true, trim: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const stageHistorySchema = new mongoose.Schema(
  {
    from: String,
    to: { type: String, required: true },
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    changedByName: String,
    note: String,
    changedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const applicationSchema = new mongoose.Schema(
  {
    candidate: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    job: { type: mongoose.Schema.Types.ObjectId, ref: "Job" },
    company: { type: mongoose.Schema.Types.ObjectId, ref: "Company" },
    coverLetter: String,
    status: {
      type: String,
      enum: APPLICATION_STATUSES,
      default: "Applied",
    },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    assignedToName: String,
    notes: [noteSchema],
    stageHistory: [stageHistorySchema],
    appliedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

applicationSchema.index({ candidate: 1, job: 1 });
applicationSchema.index({ status: 1, createdAt: -1 });

export const Application = mongoose.model("Application", applicationSchema);
