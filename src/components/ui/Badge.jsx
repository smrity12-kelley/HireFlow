import React from "react";

const STATUS_MAP = {
  open: "bg-status-successBg text-status-success border-status-successBorder",
  draft: "bg-brand-soft text-brand border-indigo-200",
  paused: "bg-status-warningBg text-status-warning border-status-warningBorder",
  closed: "bg-slate-100 text-ink-muted border-line",
  applied: "bg-slate-100 text-slate-700 border-line",
  screening: "bg-status-warningBg text-status-warning border-status-warningBorder",
  "under review": "bg-status-warningBg text-status-warning border-status-warningBorder",
  shortlisted: "bg-status-successBg text-status-success border-status-successBorder",
  interview: "bg-brand-soft text-brand border-indigo-200",
  selected: "bg-brand-soft text-brand border-indigo-200",
  hired: "bg-status-successBg text-status-success border-status-successBorder",
  rejected: "bg-status-dangerBg text-status-danger border-status-dangerBorder",
  pending: "bg-status-warningBg text-status-warning border-status-warningBorder",
  "no applications": "bg-slate-100 text-ink-muted border-line",
};

const DOT_MAP = {
  open: "bg-status-success",
  paused: "bg-status-warning",
  closed: "bg-ink-subtle",
  shortlisted: "bg-status-success",
  hired: "bg-status-success",
  interview: "bg-brand",
  selected: "bg-brand",
  rejected: "bg-status-danger",
  screening: "bg-status-warning",
  "under review": "bg-status-warning",
  pending: "bg-status-warning",
};

export function StatusBadge({ status, showDot = true, className = "" }) {
  const key = String(status || "unknown").toLowerCase();
  const tone = STATUS_MAP[key] || "bg-slate-100 text-ink-muted border-line";
  const dot = DOT_MAP[key] || "bg-ink-subtle";
  const label =
    key === "open"
      ? "Open"
      : key === "draft"
      ? "Draft"
      : key === "paused"
      ? "Paused"
      : key === "closed"
      ? "Closed"
      : status || "Unknown";

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium ${tone} ${className}`}
    >
      {showDot && <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />}
      {label}
    </span>
  );
}

export function RoleBadge({ role }) {
  const normalized = String(role || "candidate").toLowerCase();
  const isAdminTier = ["super_admin", "company_admin", "admin"].includes(
    normalized
  );
  const tone = isAdminTier
    ? "bg-navy text-white border-navy"
    : normalized !== "candidate"
    ? "bg-brand-soft text-brand border-indigo-200"
    : "bg-slate-100 text-ink border-line";
  const labelMap = {
    super_admin: "Super Admin",
    company_admin: "Company Admin",
    admin: "Administrator",
    hr_manager: "HR Manager",
    hr: "HR Recruiter",
    recruiter: "Recruiter",
    interviewer: "Interviewer",
    candidate: "Candidate",
  };
  const label = labelMap[normalized] || normalized;

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${tone}`}
    >
      {label}
    </span>
  );
}

export function SkillTag({ children }) {
  return (
    <span className="inline-flex items-center rounded-md border border-line bg-canvas px-2 py-0.5 text-xs font-medium text-ink">
      {children}
    </span>
  );
}
