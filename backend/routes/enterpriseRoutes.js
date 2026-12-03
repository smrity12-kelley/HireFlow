import { Router } from "express";
import bcrypt from "bcryptjs";
import { Company, PLAN_LIMITS } from "../models/Company.js";
import { User } from "../models/User.js";
import { Job } from "../models/Job.js";
import { AuditLog } from "../models/AuditLog.js";
import {
  ALL_ROLES,
  STAFF_ROLES,
  allow,
  auth,
  escapeRegex,
  requirePermission,
} from "../middleware/auth.js";
import { recordAudit } from "../services/auditService.js";
import {
  ensureDefaultWorkspaceAndMigrate,
  getTenantFilter,
} from "../services/tenantMigration.js";

const router = Router();

function getIntegrationEnvStatus() {
  return [
    {
      id: "google_calendar",
      name: "Google Calendar",
      category: "Calendar Sync",
      configured: Boolean(
        process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
      ),
      envRequired: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"],
      description: "Sync interview slots with Google Calendar events.",
    },
    {
      id: "smtp_email",
      name: "SMTP Email Provider",
      category: "Automated Email",
      configured: Boolean(
        process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS
      ),
      envRequired: ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS"],
      description: "Deliver candidate status updates and interview invites.",
    },
    {
      id: "video_conferencing",
      name: "Video Meeting Platforms",
      category: "Interviews",
      configured: Boolean(process.env.ZOOM_CLIENT_ID || process.env.GOOGLE_CLIENT_ID),
      envRequired: ["ZOOM_CLIENT_ID", "ZOOM_CLIENT_SECRET"],
      description: "Auto-generate Zoom or Google Meet interview links.",
    },
    {
      id: "cloud_storage",
      name: "Cloud Document Storage",
      category: "Documents",
      configured: Boolean(process.env.AWS_S3_BUCKET || process.env.CLOUDINARY_URL),
      envRequired: ["AWS_S3_BUCKET", "AWS_ACCESS_KEY_ID", "AWS_SECRET_ACCESS_KEY"],
      description: "Optional external object storage alongside private local vault.",
    },
    {
      id: "job_boards",
      name: "External Job Boards",
      category: "Sourcing",
      configured: Boolean(process.env.INDEED_API_KEY || process.env.LINKEDIN_API_KEY),
      envRequired: ["LINKEDIN_API_KEY", "INDEED_API_KEY"],
      description: "Syndicate open requisitions to partner job boards.",
    },
  ];
}

router.get("/workspace", auth, allow("hr", "admin"), async (req, res) => {
  try {
    let company = req.user.company
      ? await Company.findById(req.user.company).lean()
      : null;

    if (!company) {
      company = (await ensureDefaultWorkspaceAndMigrate()).toObject();
    }

    const [jobsUsed, membersUsed, candidatesUsed] = await Promise.all([
      Job.countDocuments({ company: company._id }),
      User.countDocuments({ company: company._id, role: { $in: STAFF_ROLES } }),
      User.countDocuments({ role: "candidate" }),
    ]);

    res.json({
      company,
      usage: {
        jobsUsed,
        membersUsed,
        candidatesUsed,
      },
      plans: PLAN_LIMITS,
      integrationsEnv: getIntegrationEnvStatus(),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.put(
  "/workspace",
  auth,
  requirePermission("manage_company"),
  async (req, res) => {
    try {
      const companyId =
        req.user.company || (await ensureDefaultWorkspaceAndMigrate())._id;

      const editable = [
        "name",
        "industry",
        "website",
        "size",
        "location",
        "description",
      ];
      const updates = {};
      editable.forEach((f) => {
        if (req.body[f] !== undefined) updates[f] = req.body[f];
      });

      if (req.body.plan && PLAN_LIMITS[req.body.plan]) {
        updates.plan = req.body.plan;
        updates.limits = {
          maxJobs: PLAN_LIMITS[req.body.plan].maxJobs,
          maxTeamMembers: PLAN_LIMITS[req.body.plan].maxTeamMembers,
          maxCandidates: PLAN_LIMITS[req.body.plan].maxCandidates,
        };
      }

      if (req.body.integrations && typeof req.body.integrations === "object") {
        updates.integrations = req.body.integrations;
      }

      const updated = await Company.findByIdAndUpdate(companyId, updates, {
        new: true,
      }).lean();

      await recordAudit({
        req,
        company: companyId,
        action: req.body.plan ? "company.plan_update" : "company.update",
        targetType: "Company",
        targetId: companyId,
        details: req.body.plan
          ? `Workspace plan updated to ${req.body.plan}`
          : `Workspace profile updated (${updated?.name})`,
      });

      res.json(updated);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);

router.get(
  "/team",
  auth,
  allow("hr", "admin"),
  async (req, res) => {
    try {
      const filter = {
        ...getTenantFilter(req.user),
        role: { $in: STAFF_ROLES },
      };
      const members = await User.find(filter)
        .select("-password")
        .sort({ createdAt: -1 })
        .lean();
      res.json(members);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);

router.post(
  "/team",
  auth,
  requirePermission("manage_users"),
  async (req, res) => {
    try {
      const { name, email, password, role = "recruiter" } = req.body;
      if (!name?.trim() || !email?.trim() || !password || password.length < 6) {
        return res.status(400).json({
          message: "Name, valid email, and password (min 6 chars) are required.",
        });
      }

      if (!STAFF_ROLES.includes(role) || role === "super_admin") {
        return res.status(400).json({ message: "Invalid staff role selected." });
      }

      const companyId =
        req.user.company || (await ensureDefaultWorkspaceAndMigrate())._id;
      const company = await Company.findById(companyId).lean();
      const memberCount = await User.countDocuments({
        company: companyId,
        role: { $in: STAFF_ROLES },
      });

      if (company?.limits?.maxTeamMembers && memberCount >= company.limits.maxTeamMembers) {
        return res.status(403).json({
          message: `Team member limit (${company.limits.maxTeamMembers}) reached for the ${company.plan} plan.`,
        });
      }

      const cleanEmail = email.trim().toLowerCase();
      const existing = await User.findOne({
        email: new RegExp("^" + escapeRegex(cleanEmail) + "$", "i"),
      });
      if (existing) {
        return res.status(409).json({ message: "Email is already registered." });
      }

      const hash = await bcrypt.hash(password, 10);
      const created = await User.create({
        name: name.trim(),
        email: cleanEmail,
        password: hash,
        role,
        company: companyId,
      });

      await recordAudit({
        req,
        company: companyId,
        action: "user.invite",
        targetType: "User",
        targetId: created._id,
        details: `Added ${created.name} (${created.role}) to workspace`,
      });

      const safe = await User.findById(created._id).select("-password").lean();
      res.status(201).json(safe);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);

router.put(
  "/team/:id/role",
  auth,
  requirePermission("manage_users"),
  async (req, res) => {
    try {
      const { role } = req.body;
      if (!ALL_ROLES.includes(role) || role === "super_admin") {
        return res.status(400).json({ message: "Invalid role." });
      }

      const target = await User.findOne({
        _id: req.params.id,
        ...getTenantFilter(req.user),
      });
      if (!target) {
        return res.status(404).json({ message: "Team member not found." });
      }

      const prevRole = target.role;
      target.role = role;
      await target.save();

      await recordAudit({
        req,
        company: target.company,
        action: "user.role_update",
        targetType: "User",
        targetId: target._id,
        details: `Updated ${target.name} role from ${prevRole} to ${role}`,
      });

      res.json({
        _id: target._id,
        name: target.name,
        email: target.email,
        role: target.role,
      });
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);

router.get(
  "/audit-logs",
  auth,
  requirePermission("view_audit_logs"),
  async (req, res) => {
    try {
      const { action = "" } = req.query;
      const filter = { ...getTenantFilter(req.user) };
      if (action) filter.action = action;

      const logs = await AuditLog.find(filter)
        .sort({ createdAt: -1 })
        .limit(100)
        .lean();
      res.json(logs);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);

export default router;
