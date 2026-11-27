import React from "react";

const STATUS_MAP = {
  open: "bg-status-successBg text-status-success border-status-successBorder",
  paused: "bg-status-warningBg text-status-warning border-status-warningBorder",
  closed: "bg-slate-100 text-ink-muted border-line",
  applied: "bg-slate-100 text-slate-700 border-line",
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
  const tone =
    normalized === "admin"
      ? "bg-navy text-white border-navy"
      : normalized === "hr"
      ? "bg-brand-soft text-brand border-indigo-200"
      : "bg-slate-100 text-ink border-line";
  const label =
    normalized === "hr"
      ? "HR Recruiter"
      : normalized === "admin"
      ? "Administrator"
      : "Candidate";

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
