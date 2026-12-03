import mongoose from "mongoose";

const emailTemplateSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      enum: [
        "application_confirmation",
        "shortlisted",
        "interview_invitation",
        "interview_reminder",
        "status_update",
        "selected",
        "rejected",
      ],
    },
    name: { type: String, required: true },
    subject: { type: String, required: true },
    body: { type: String, required: true },
    requiresApproval: { type: Boolean, default: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

export const EmailTemplate = mongoose.model(
  "EmailTemplate",
  emailTemplateSchema
);
