import mongoose from "mongoose";

const evaluationSchema = new mongoose.Schema(
  {
    technicalKnowledge: { type: Number, min: 1, max: 5 },
    communication: { type: Number, min: 1, max: 5 },
    problemSolving: { type: Number, min: 1, max: 5 },
    roleSuitability: { type: Number, min: 1, max: 5 },
    relevantExperience: { type: Number, min: 1, max: 5 },
    strengths: String,
    improvements: String,
    recommendation: {
      type: String,
      enum: ["Strong Hire", "Hire", "Hold", "No Hire"],
    },
    submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    submittedByName: String,
    submittedAt: Date,
  },
  { _id: false }
);

const interviewSchema = new mongoose.Schema(
  {
    application: { type: mongoose.Schema.Types.ObjectId, ref: "Application" },
    company: { type: mongoose.Schema.Types.ObjectId, ref: "Company" },
    date: { type: String, required: true },
    time: { type: String, required: true },
    mode: { type: String, default: "Online" },
    meetingLink: String,
    interviewerName: String,
    interviewerEmail: String,
    notes: String,
    feedback: String,
    evaluation: evaluationSchema,
    result: { type: String, default: "Pending" },
  },
  { timestamps: true }
);

interviewSchema.index({ application: 1, date: 1, time: 1 });
interviewSchema.index({ result: 1, date: 1 });

export const Interview = mongoose.model("Interview", interviewSchema);
