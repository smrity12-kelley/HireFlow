import { AuditLog } from "../models/AuditLog.js";

export async function recordAudit({
  req,
  actor,
  company,
  action,
  targetType = "",
  targetId = "",
  details = "",
}) {
  try {
    const u = actor || req?.user;
    await AuditLog.create({
      actor: u?.id || u?._id || undefined,
      actorName: u?.name || "System",
      actorEmail: u?.email || "",
      actorRole: u?.role || "",
      company: company || u?.company || undefined,
      action,
      targetType,
      targetId: targetId ? String(targetId) : "",
      details,
      ip: req?.ip || req?.headers?.["x-forwarded-for"] || "",
    });
  } catch {
    // Audit logging must not crash primary business flows
  }
}
