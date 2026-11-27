import React, { useState } from "react";
import { Card, CardHeader } from "../ui/Card";

const PIPELINE_COLORS = {
  Applied: "#64748B",
  "Under Review": "#D97706",
  Shortlisted: "#0F766E",
  Interview: "#5145CD",
  Selected: "#A78BFA",
  Hired: "#172554",
  Rejected: "#DC2626",
};

export function PipelineBreakdownChart({ data = [] }) {
  const total = data.reduce((sum, item) => sum + (item.count || 0), 0);

  return (
    <Card>
      <CardHeader
        title="Hiring Pipeline Distribution"
        subtitle={
          total > 0
            ? `${total} total applications across pipeline stages`
            : "Real-time breakdown by application stage"
        }
      />
      {total === 0 ? (
        <div className="flex h-48 items-center justify-center rounded-control border border-dashed border-line bg-canvas/50 text-sm text-ink-muted">
          No application data yet. Stage distribution will appear here automatically.
        </div>
      ) : (
        <div className="space-y-3">
          {data.map((item) => {
            const pct = total > 0 ? Math.round((item.count / total) * 100) : 0;
            const barColor = PIPELINE_COLORS[item.status] || "#5145CD";
            return (
              <div key={item.status} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: barColor }}
                    />
                    <span className="font-medium text-ink">{item.status}</span>
                  </div>
                  <span className="font-semibold text-ink tabular-nums">
                    {item.count}{" "}
                    <span className="font-normal text-ink-muted">({pct}%)</span>
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.max(item.count > 0 ? 4 : 0, pct)}%`,
                      backgroundColor: barColor,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

export function MonthlyActivityChart({ data = [] }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const maxVal = Math.max(
    4,
    ...data.map((d) => Math.max(d.applications || 0, d.interviews || 0))
  );
  const hasAny = data.some((d) => d.applications > 0 || d.interviews > 0);

  return (
    <Card>
      <CardHeader
        title="Recruitment Velocity"
        subtitle="Applications and interviews over the last 6 months"
        action={
          <div className="flex items-center gap-3 text-xs text-ink-muted">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-brand" />
              Applications
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-brand-lavender" />
              Interviews
            </span>
          </div>
        }
      />

      {!hasAny ? (
        <div className="flex h-48 items-center justify-center rounded-control border border-dashed border-line bg-canvas/50 text-sm text-ink-muted">
          No monthly activity recorded yet.
        </div>
      ) : (
        <div className="relative pt-2">
          <div className="grid grid-cols-6 gap-3 items-end h-48 border-b border-line pb-2 px-1">
            {data.map((item, idx) => {
              const appHeight = Math.round(((item.applications || 0) / maxVal) * 100);
              const ivHeight = Math.round(((item.interviews || 0) / maxVal) * 100);
              const isHovered = hoveredIdx === idx;
              return (
                <div
                  key={item.key || item.label}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className="relative flex h-full flex-col items-center justify-end gap-1.5"
                >
                  {isHovered && (
                    <div className="absolute -top-9 z-10 whitespace-nowrap rounded-lg border border-line bg-navy px-2.5 py-1 text-[11px] font-medium text-white shadow-sm tabular-nums">
                      {item.label}: {item.applications} apps · {item.interviews} iv
                    </div>
                  )}
                  <div className="flex h-full w-full items-end justify-center gap-1.5">
                    <div
                      className="w-4 sm:w-5 rounded-t-md bg-brand transition-all duration-200 hover:bg-brand-hover"
                      style={{
                        height: `${item.applications > 0 ? Math.max(8, appHeight) : 2}%`,
                        opacity: item.applications > 0 ? 1 : 0.2,
                      }}
                      title={`${item.applications} applications`}
                    />
                    <div
                      className="w-4 sm:w-5 rounded-t-md bg-brand-lavender transition-all duration-200"
                      style={{
                        height: `${item.interviews > 0 ? Math.max(8, ivHeight) : 2}%`,
                        opacity: item.interviews > 0 ? 1 : 0.2,
                      }}
                      title={`${item.interviews} interviews`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-2 grid grid-cols-6 gap-3 px-1 text-center">
            {data.map((item) => (
              <span
                key={item.key || item.label}
                className="text-xs font-medium text-ink-muted"
              >
                {item.label}
              </span>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}
