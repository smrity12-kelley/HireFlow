import mongoose from "mongoose";

const interviewKitSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    role: { type: String, required: true, trim: true },
    experienceLevel: String,
    round: { type: String, default: "Technical Round" },
    skills: [String],
    job: { type: mongoose.Schema.Types.ObjectId, ref: "Job" },
    company: { type: mongoose.Schema.Types.ObjectId, ref: "Company" },
    technicalQuestions: [String],
    hrQuestions: [String],
    scenarioQuestions: [String],
    problemSolvingQuestions: [String],
    evaluationCriteria: [String],
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

interviewKitSchema.index({ createdBy: 1, createdAt: -1 });

export const InterviewKit = mongoose.model("InterviewKit", interviewKitSchema);
