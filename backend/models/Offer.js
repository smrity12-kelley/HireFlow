import mongoose from "mongoose";

const offerHistorySchema = new mongoose.Schema(
  {
    action: { type: String, required: true },
    actorName: String,
    note: String,
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const offerSchema = new mongoose.Schema(
  {
    candidate: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    job: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Job",
      required: true,
    },
    company: { type: mongoose.Schema.Types.ObjectId, ref: "Company" },
    application: { type: mongoose.Schema.Types.ObjectId, ref: "Application" },
    designation: { type: String, required: true, trim: true },
    compensation: { type: String, required: true, trim: true },
    bonus: String,
    joiningDate: { type: String, required: true },
    terms: String,
    status: {
      type: String,
      enum: [
        "draft",
        "pending_approval",
        "approved",
        "sent",
        "accepted",
        "declined",
      ],
      default: "draft",
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    approvedByName: String,
    history: [offerHistorySchema],
  },
  { timestamps: true }
);

offerSchema.index({ candidate: 1, createdAt: -1 });
offerSchema.index({ status: 1 });

export const Offer = mongoose.model("Offer", offerSchema);
