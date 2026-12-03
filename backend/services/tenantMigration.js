import mongoose from "mongoose";
import { Company, PLAN_LIMITS } from "../models/Company.js";
import { User } from "../models/User.js";
import { Job } from "../models/Job.js";
import { Application } from "../models/Application.js";
import { Interview } from "../models/Interview.js";
import { Offer } from "../models/Offer.js";
import { Task } from "../models/Task.js";
import { Document } from "../models/Document.js";
import { InterviewKit } from "../models/InterviewKit.js";
import { EmailLog } from "../models/EmailLog.js";
import { STAFF_ROLES } from "../middleware/auth.js";

/**
 * Safely ensures a default workspace exists and backfills any legacy records
 * created before multi-tenancy was introduced, without altering existing data.
 */
export async function ensureDefaultWorkspaceAndMigrate() {
  let defaultCompany = await Company.findOne({ slug: "default-workspace" });
  if (!defaultCompany) {
    defaultCompany = await Company.create({
      name: "HireFlow Workspace",
      slug: "default-workspace",
      industry: "Recruitment & Talent",
      plan: "enterprise",
      limits: PLAN_LIMITS.enterprise,
    });
  }

  const missingFilter = { $or: [{ company: { $exists: false } }, { company: null }] };

  await Promise.all([
    User.updateMany(
      { ...missingFilter, role: { $in: STAFF_ROLES } },
      { $set: { company: defaultCompany._id } }
    ),
    Job.updateMany(missingFilter, { $set: { company: defaultCompany._id } }),
    Application.updateMany(missingFilter, {
      $set: { company: defaultCompany._id },
    }),
    Interview.updateMany(missingFilter, {
      $set: { company: defaultCompany._id },
    }),
    Offer.updateMany(missingFilter, { $set: { company: defaultCompany._id } }),
    Task.updateMany(missingFilter, { $set: { company: defaultCompany._id } }),
    Document.updateMany(missingFilter, {
      $set: { company: defaultCompany._id },
    }),
    InterviewKit.updateMany(missingFilter, {
      $set: { company: defaultCompany._id },
    }),
    EmailLog.updateMany(missingFilter, {
      $set: { company: defaultCompany._id },
    }),
  ]);

  return defaultCompany;
}

export function getTenantFilter(user) {
  if (!user) return { _id: null };
  if (user.role === "super_admin") return {};
  if (user.company) return { company: user.company };
  return { _id: null };
}

export function getTenantObjectIdFilter(user) {
  if (!user) return { _id: null };
  if (user.role === "super_admin") return {};
  if (user.company && mongoose.Types.ObjectId.isValid(user.company)) {
    return { company: new mongoose.Types.ObjectId(user.company) };
  }
  return { _id: null };
}

/**
 * Returns a Mongoose filter scoping candidate users strictly to those
 * imported by the tenant OR who have applied to at least one job in the tenant.
 */
export async function getTenantCandidateFilter(user) {
  if (!user) return { _id: null };
  if (user.role === "super_admin") return { role: "candidate" };
  if (!user.company) return { _id: null };

  const tenantApps = await Application.find({ company: user.company })
    .distinct("candidate");
  return {
    role: "candidate",
    $or: [
      { createdByCompany: user.company },
      { _id: { $in: tenantApps } },
    ],
  };
}
