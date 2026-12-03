import mongoose from "mongoose";

const auditLogSchema = new mongoose.Schema(
  {
    actor: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    actorName: String,
    actorEmail: String,
    actorRole: String,
    company: { type: mongoose.Schema.Types.ObjectId, ref: "Company" },
    action: { type: String, required: true },
    targetType: String,
    targetId: String,
    details: String,
    ip: String,
  },
  { timestamps: true }
);

auditLogSchema.index({ company: 1, createdAt: -1 });
auditLogSchema.index({ action: 1, createdAt: -1 });

export const AuditLog = mongoose.model("AuditLog", auditLogSchema);
