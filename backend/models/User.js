import mongoose from "mongoose";
import { ALL_ROLES } from "../middleware/auth.js";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, unique: true, required: true, trim: true },
    password: { type: String, required: true },
    role: {
      type: String,
      enum: ALL_ROLES,
      default: "candidate",
    },
    company: { type: mongoose.Schema.Types.ObjectId, ref: "Company" },
    createdByCompany: { type: mongoose.Schema.Types.ObjectId, ref: "Company" },
    phone: String,
    skills: [String],
    education: String,
    experience: String,
    companies: [String],
    projects: [String],
    certifications: [String],
    parsedResumeText: String,
    resume: String,
  },
  { timestamps: true }
);

userSchema.index({ role: 1, createdAt: -1 });
userSchema.index({ company: 1, role: 1 });
userSchema.index({ phone: 1 });

export const User = mongoose.model("User", userSchema);
