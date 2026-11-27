import React from "react";
import { Loader2 } from "lucide-react";

const VARIANTS = {
  primary:
    "bg-brand text-white border-brand hover:bg-brand-hover focus:ring-brand/25 shadow-sm",
  navy: "bg-navy text-white border-navy hover:bg-navy-900 focus:ring-navy/25 shadow-sm",
  secondary:
    "bg-white text-ink border-line hover:bg-canvas hover:border-slate-300 focus:ring-brand/20",
  ghost:
    "bg-transparent text-ink-muted border-transparent hover:bg-slate-100 hover:text-ink focus:ring-brand/20",
  danger:
    "bg-status-dangerBg text-status-danger border-status-dangerBorder hover:bg-red-100 focus:ring-status-danger/20",
  success:
    "bg-status-successBg text-status-success border-status-successBorder hover:bg-teal-100 focus:ring-status-success/20",
};

const SIZES = {
  sm: "h-8 px-3 text-xs gap-1.5 rounded-lg",
  md: "h-10 px-4 text-sm gap-2 rounded-control",
  lg: "h-11 px-5 text-sm gap-2 rounded-control",
};

export function Button({
  children,
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  className = "",
  type = "button",
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center border font-medium transition-all duration-150 focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-60 ${
        VARIANTS[variant] || VARIANTS.primary
      } ${SIZES[size] || SIZES.md} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}
