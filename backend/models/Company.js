import mongoose from "mongoose";

export const PLAN_LIMITS = {
  starter: { maxJobs: 10, maxTeamMembers: 5, maxCandidates: 200, priceLabel: "$0 / Starter" },
  growth: { maxJobs: 50, maxTeamMembers: 25, maxCandidates: 2000, priceLabel: "$79 / mo" },
  enterprise: { maxJobs: 99999, maxTeamMembers: 99999, maxCandidates: 999999, priceLabel: "Custom Enterprise" },
};

const companySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, unique: true, lowercase: true, trim: true },
    industry: { type: String, default: "Technology" },
    website: String,
    size: String,
    location: String,
    description: String,
    plan: {
      type: String,
      enum: ["starter", "growth", "enterprise"],
      default: "starter",
    },
    subscriptionStatus: {
      type: String,
      enum: ["active", "trialing", "past_due"],
      default: "active",
    },
    limits: {
      maxJobs: { type: Number, default: 10 },
      maxTeamMembers: { type: Number, default: 5 },
      maxCandidates: { type: Number, default: 200 },
    },
    integrations: {
      googleCalendarEnabled: { type: Boolean, default: false },
      videoProvider: { type: String, default: "google_meet" },
      cloudStorageProvider: { type: String, default: "local_private" },
      jobBoards: [String],
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

export const Company = mongoose.model("Company", companySchema);
