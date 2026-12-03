import mongoose from "mongoose";

const jobSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    department: { type: String, trim: true },
    description: { type: String, required: true },
    skills: [String],
    experience: String,
    salary: String,
    location: String,
    type: { type: String, default: "Full-time" },
    deadline: String,
    status: { type: String, default: "open" },
    company: { type: mongoose.Schema.Types.ObjectId, ref: "Company" },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

jobSchema.index({ status: 1, createdAt: -1 });
jobSchema.index({ company: 1, status: 1 });

export const Job = mongoose.model("Job", jobSchema);
