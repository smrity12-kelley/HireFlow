import mongoose from "mongoose";

const documentSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    company: { type: mongoose.Schema.Types.ObjectId, ref: "Company" },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    title: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ["resume", "candidate_doc", "interview_doc", "offer_letter"],
      default: "candidate_doc",
    },
    filename: { type: String, required: true },
    originalName: String,
    mimetype: String,
    size: Number,
    application: { type: mongoose.Schema.Types.ObjectId, ref: "Application" },
  },
  { timestamps: true }
);

documentSchema.index({ owner: 1, category: 1, createdAt: -1 });

export const Document = mongoose.model("Document", documentSchema);
