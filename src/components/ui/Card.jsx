import React from "react";

export function Card({ children, className = "", padding = "p-5" }) {
  return (
    <div
      className={`rounded-card border border-line bg-surface shadow-card ${padding} ${className}`}
    >
      {children}
    </div>
  );
}

export function CardHeader({ title, subtitle, action, className = "" }) {
  return (
    <div
      className={`mb-4 flex flex-wrap items-start justify-between gap-3 ${className}`}
    >
      <div>
        <h2 className="font-heading text-base font-bold text-ink">{title}</h2>
        {subtitle && (
          <p className="mt-0.5 text-xs text-ink-muted">{subtitle}</p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function MetricCard({
  icon: Icon,
  label,
  value,
  sublabel,
  accent = "indigo",
  onClick,
}) {
  const accentMap = {
    indigo: "bg-brand-soft text-brand border-indigo-100",
    navy: "bg-slate-100 text-navy border-slate-200",
    teal: "bg-status-successBg text-status-success border-status-successBorder",
    amber: "bg-status-warningBg text-status-warning border-status-warningBorder",
    lavender: "bg-violet-50 text-violet-700 border-violet-200",
  };

  const Comp = onClick ? "button" : "div";

  return (
    <Comp
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={`group flex w-full flex-col justify-between rounded-card border border-line bg-surface p-4 text-left shadow-card transition-all duration-150 ${
        onClick ? "hover:border-brand/40 hover:shadow-elevated" : ""
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-ink-muted">{label}</span>
        {Icon && (
          <div
            className={`flex h-9 w-9 items-center justify-center rounded-control border ${
              accentMap[accent] || accentMap.indigo
            }`}
          >
            <Icon className="h-4 w-4" />
          </div>
        )}
      </div>
      <div className="mt-3 flex items-baseline justify-between gap-2">
        <span className="font-sans text-2xl font-bold tracking-tight text-ink tabular-nums">
          {value ?? 0}
        </span>
        {sublabel && (
          <span className="text-xs font-medium text-ink-muted">{sublabel}</span>
        )}
      </div>
    </Comp>
  );
}
