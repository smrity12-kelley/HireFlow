import jwt from "jsonwebtoken";
import multer from "multer";

export const ALL_ROLES = [
  "super_admin",
  "company_admin",
  "admin",
  "hr_manager",
  "hr",
  "recruiter",
  "interviewer",
  "candidate",
];

export const STAFF_ROLES = [
  "super_admin",
  "company_admin",
  "admin",
  "hr_manager",
  "hr",
  "recruiter",
  "interviewer",
];

export const ROLE_PERMISSIONS = {
  super_admin: ["*"],
  company_admin: [
    "manage_users",
    "manage_company",
    "manage_jobs",
    "view_candidates",
    "update_applications",
    "schedule_interviews",
    "submit_feedback",
    "view_analytics",
    "manage_offers",
    "view_audit_logs",
  ],
  admin: [
    "manage_users",
    "manage_company",
    "manage_jobs",
    "view_candidates",
    "update_applications",
    "schedule_interviews",
    "submit_feedback",
    "view_analytics",
    "manage_offers",
    "view_audit_logs",
  ],
  hr_manager: [
    "manage_users",
    "manage_jobs",
    "view_candidates",
    "update_applications",
    "schedule_interviews",
    "submit_feedback",
    "view_analytics",
    "manage_offers",
    "view_audit_logs",
  ],
  hr: [
    "manage_users",
    "manage_company",
    "manage_jobs",
    "view_candidates",
    "update_applications",
    "schedule_interviews",
    "submit_feedback",
    "view_analytics",
    "manage_offers",
    "view_audit_logs",
  ],
  recruiter: [
    "manage_jobs",
    "view_candidates",
    "update_applications",
    "schedule_interviews",
    "submit_feedback",
    "view_analytics",
  ],
  interviewer: ["schedule_interviews", "submit_feedback", "view_candidates"],
  candidate: [],
};

export const escapeRegex = (str = "") =>
  String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const isStaffRole = (role) => STAFF_ROLES.includes(role);

export const hasPermission = (role, permission) => {
  const perms = ROLE_PERMISSIONS[role] || [];
  return perms.includes("*") || perms.includes(permission);
};

export const auth = (req, res, next) => {
  try {
    const token = (req.headers.authorization || "").replace("Bearer ", "");
    if (!token) {
      return res.status(401).json({ message: "Authentication required" });
    }
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ message: "Invalid or expired token" });
  }
};

export const optionalAuth = (req, _res, next) => {
  try {
    const token = (req.headers.authorization || "").replace("Bearer ", "");
    if (token) {
      req.user = jwt.verify(token, process.env.JWT_SECRET);
    }
  } catch {
    // Ignore invalid optional token
  }
  next();
};

/**
 * Backward-compatible role middleware:
 * allow("admin", "hr") automatically grants access to granular staff roles
 * (company_admin, hr_manager, recruiter, interviewer, super_admin) as appropriate.
 */
export const allow = (...roles) => {
  return (req, res, next) => {
    const userRole = req.user?.role;
    if (!userRole) {
      return res.status(403).json({ message: "Access denied" });
    }
    if (roles.includes(userRole) || userRole === "super_admin") {
      return next();
    }
    if (
      roles.includes("hr") &&
      ["company_admin", "hr_manager", "recruiter", "interviewer"].includes(
        userRole
      )
    ) {
      return next();
    }
    if (roles.includes("admin") && userRole === "company_admin") {
      return next();
    }
    return res.status(403).json({ message: "Access denied" });
  };
};

export const requirePermission = (permission) => {
  return (req, res, next) => {
    const userRole = req.user?.role;
    if (userRole && hasPermission(userRole, permission)) {
      return next();
    }
    return res.status(403).json({
      message: `Missing required permission: ${permission}`,
    });
  };
};

export const upload = multer({
  storage: multer.diskStorage({
    destination: "uploads/",
    filename: (_req, file, cb) => {
      const filename =
        Date.now() + "-" + file.originalname.replace(/\s+/g, "-");
      cb(null, filename);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
});
