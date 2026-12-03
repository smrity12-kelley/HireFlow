import mongoose from "mongoose";

const emailLogSchema = new mongoose.Schema(
  {
    recipientEmail: { type: String, required: true },
    recipientName: String,
    templateKey: String,
    subject: { type: String, required: true },
    body: { type: String, required: true },
    status: {
      type: String,
      enum: ["pending_approval", "sent", "failed"],
      default: "pending_approval",
    },
    errorMessage: String,
    attempts: { type: Number, default: 0 },
    sentAt: Date,
    application: { type: mongoose.Schema.Types.ObjectId, ref: "Application" },
    candidate: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    company: { type: mongoose.Schema.Types.ObjectId, ref: "Company" },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

emailLogSchema.index({ status: 1, createdAt: -1 });
emailLogSchema.index({ application: 1 });

export const EmailLog = mongoose.model("EmailLog", emailLogSchema);
