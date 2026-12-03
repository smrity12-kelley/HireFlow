import React, { useCallback, useEffect, useState } from "react";
import {
  BriefcaseBusiness,
  CalendarDays,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  TrendingUp,
  Users,
  XCircle,
} from "lucide-react";
import { AppShell, PageHeader } from "../components/layout/AppShell";
import { Button } from "../components/ui/Button";
import { Card, CardHeader, MetricCard } from "../components/ui/Card";
import { StatusBadge } from "../components/ui/Badge";
import { MonthlyActivityChart } from "../components/charts/RecruitmentCharts";
import {
  DataTable,
  ErrorState,
  FilterSelect,
  Skeleton,
} from "../components/ui/DataDisplay";
import { useToast } from "../context/ToastContext";
import { api, getErrorMessage } from "../lib/api";

export function AnalyticsPage() {
  const toast = useToast();

  const [jobs, setJobs] = useState([]);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [jobId, setJobId] = useState("");

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get("/jobs", { params: { status: "all" } })
      .then((r) => setJobs(Array.isArray(r.data) ? r.data : []))
      .catch(() => {});
  }, []);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.get("/analytics", {
        params: { from, to, jobId },
      });
      setData(res.data);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load recruitment analytics."));
    } finally {
      setLoading(false);
    }
  }, [from, to, jobId]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const res = await api.get("/analytics/export", {
        params: { from, to, jobId },
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute(
        "download",
        `hireflow-analytics-${new Date().toISOString().slice(0, 10)}.csv`
      );
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success("CSV report exported", "Download started.");
    } catch (err) {
      toast.error("Export failed", getErrorMessage(err));
    } finally {
      setExporting(false);
    }
  };

  const kpis = data?.kpis || {};
  const adv = data?.advanced || {};
  const funnel = data?.funnel || [];
  const maxFunnel = Math.max(1, ...funnel.map((f) => f.count || 0));

  const jobColumns = [
    {
      key: "title",
      label: "Job Position",
      render: (r) => <span className="font-semibold text-navy">{r.title}</span>,
    },
    {
      key: "status",
      label: "Status",
      render: (r) => <StatusBadge status={r.status || "open"} />,
    },
    {
      key: "applications",
      label: "Applications",
      render: (r) => <span className="tabular-nums font-medium">{r.applications}</span>,
    },
    {
      key: "shortlisted",
      label: "Shortlisted",
      render: (r) => <span className="tabular-nums">{r.shortlisted}</span>,
    },
    {
      key: "interviews",
      label: "Interviews",
      render: (r) => <span className="tabular-nums">{r.interviews}</span>,
    },
    {
      key: "selected",
      label: "Selected / Hired",
      render: (r) => (
        <span className="tabular-nums font-semibold text-status-success">
          {r.selected}
        </span>
      ),
    },
    {
      key: "rejected",
      label: "Rejected",
      render: (r) => (
        <span className="tabular-nums text-status-danger">{r.rejected}</span>
      ),
    },
  ];

  return (
    <AppShell>
      <PageHeader
        kicker="Real-Data Intelligence"
        title="Recruitment Analytics"
        description="Track hiring funnel efficiency, time to hire, conversion ratios, and export live CSV reports."
        action={
          <Button onClick={handleExportCsv} loading={exporting}>
            <Download className="h-4 w-4" />
            Export CSV Report
          </Button>
        }
      />

      <div className="space-y-6">
        {/* Filters */}
        <Card padding="p-4">
          <div className="flex flex-wrap items-end gap-3">
            <label className="space-y-1 text-xs font-semibold text-ink">
              <span>From date</span>
              <input
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="block h-10 rounded-control border border-line bg-white px-3 text-sm"
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-ink">
              <span>To date</span>
              <input
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="block h-10 rounded-control border border-line bg-white px-3 text-sm"
              />
            </label>
            <div className="min-w-[220px] flex-1 space-y-1 text-xs font-semibold text-ink">
              <span>Filter by job</span>
              <FilterSelect
                value={jobId}
                onChange={setJobId}
                className="w-full"
              >
                <option value="">All jobs</option>
                {jobs.map((j) => (
                  <option key={j._id} value={j._id}>
                    {j.title}
                  </option>
                ))}
              </FilterSelect>
            </div>
            {(from || to || jobId) && (
              <Button
                variant="secondary"
                onClick={() => {
                  setFrom("");
                  setTo("");
                  setJobId("");
                }}
              >
                Clear filters
              </Button>
            )}
          </div>
        </Card>

        {error ? (
          <ErrorState description={error} onRetry={loadAnalytics} />
        ) : loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-24 rounded-card" />
            ))}
          </div>
        ) : (
          <>
            {/* 8 KPI Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <MetricCard
                icon={BriefcaseBusiness}
                label="Total Jobs"
                value={kpis.totalJobs ?? 0}
                sublabel={`${kpis.activeJobs ?? 0} active`}
                accent="navy"
              />
              <MetricCard
                icon={Users}
                label="Total Candidates"
                value={kpis.totalCandidates ?? 0}
                accent="indigo"
              />
              <MetricCard
                icon={FileText}
                label="Total Applications"
                value={kpis.totalApplications ?? 0}
                accent="lavender"
              />
              <MetricCard
                icon={CheckCircle2}
                label="Shortlisted"
                value={kpis.shortlisted ?? 0}
                accent="teal"
              />
              <MetricCard
                icon={CalendarDays}
                label="Interviews Scheduled"
                value={kpis.interviewsScheduled ?? 0}
                accent="amber"
              />
              <MetricCard
                icon={TrendingUp}
                label="Selected / Hired"
                value={kpis.selected ?? 0}
                accent="teal"
              />
              <MetricCard
                icon={XCircle}
                label="Rejected"
                value={kpis.rejected ?? 0}
                accent="navy"
              />
              <MetricCard
                icon={Clock}
                label="Avg Time to Hire"
                value={`${adv.avgTimeToHireDays ?? 0}d`}
                sublabel="Applied → Selected"
                accent="indigo"
              />
            </div>

            {/* Conversion Ratios */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Card padding="p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Application Conversion Rate
                </p>
                <p className="mt-2 font-sans text-3xl font-extrabold text-navy tabular-nums">
                  {adv.conversionRate ?? 0}%
                </p>
                <p className="mt-1 text-xs text-ink-muted">
                  Percentage of total applications reaching Selected or Hired.
                </p>
              </Card>
              <Card padding="p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Interview-to-Selection Ratio
                </p>
                <p className="mt-2 font-sans text-3xl font-extrabold text-brand tabular-nums">
                  {adv.interviewToSelectionRatio ?? 0}%
                </p>
                <p className="mt-1 text-xs text-ink-muted">
                  Share of evaluated interviews resulting in a Selected outcome.
                </p>
              </Card>
            </div>

            {/* Funnel + Monthly Trends */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <Card>
                <CardHeader
                  title="Hiring Funnel"
                  subtitle="Cumulative candidate progression through stages"
                />
                <div className="space-y-3">
                  {funnel.map((step) => {
                    const pct = Math.round((step.count / maxFunnel) * 100);
                    return (
                      <div key={step.stage} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-semibold text-ink">
                            {step.stage}
                          </span>
                          <span className="font-bold text-navy tabular-nums">
                            {step.count}
                          </span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-brand transition-all duration-300"
                            style={{ width: `${step.count > 0 ? Math.max(5, pct) : 0}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>

              <MonthlyActivityChart data={data?.monthlyTrends || []} />
            </div>

            {/* Source Breakdown & Job Performance */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <Card className="lg:col-span-4">
                <CardHeader
                  title="Source-Wise Applications"
                  subtitle="Derived from candidate entry path"
                />
                <div className="space-y-3">
                  {(data?.sources || []).map((s) => (
                    <div
                      key={s.source}
                      className="flex items-center justify-between rounded-control border border-line bg-canvas/50 px-3.5 py-2.5 text-sm"
                    >
                      <span className="font-medium text-ink">{s.source}</span>
                      <span className="font-bold text-navy tabular-nums">
                        {s.count}
                      </span>
                    </div>
                  ))}
                </div>
              </Card>

              <div className="lg:col-span-8">
                <Card padding="p-5">
                  <CardHeader
                    title="Job-Wise Performance"
                    subtitle="Application and interview outcomes per requisition"
                  />
                  <DataTable
                    columns={jobColumns}
                    data={data?.jobPerformance || []}
                    keyField="jobId"
                  />
                </Card>
              </div>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
