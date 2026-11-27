import React, { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowUpRight,
  BriefcaseBusiness,
  CalendarDays,
  CheckCircle2,
  Clock3,
  FileText,
  MapPin,
  Plus,
  ShieldCheck,
  UserCheck,
  Users,
  Video,
} from "lucide-react";
import { AppShell } from "../components/layout/AppShell";
import { Card, CardHeader, MetricCard } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { StatusBadge } from "../components/ui/Badge";
import { EmptyState, ErrorState, Skeleton } from "../components/ui/DataDisplay";
import {
  MonthlyActivityChart,
  PipelineBreakdownChart,
} from "../components/charts/RecruitmentCharts";
import { useAuth } from "../context/AuthContext";
import {
  api,
  formatDate,
  formatRelativeTime,
  getErrorMessage,
  getInitials,
} from "../lib/api";

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function DashboardPage() {
  const { user, isStaff } = useAuth();
  const navigate = useNavigate();

  const [stats, setStats] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [apps, setApps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const dashEndpoint = isStaff ? "/dashboard" : "/dashboard/candidate";
      const [dashRes, jobsRes] = await Promise.all([
        api.get(dashEndpoint),
        api.get("/jobs", { params: { status: "open" } }),
      ]);
      const d = dashRes.data || {};
      setStats(d);
      setJobs(Array.isArray(jobsRes.data) ? jobsRes.data.slice(0, 5) : []);

      if (d.recentApplications) {
        setApps(d.recentApplications);
      } else {
        const appRes = await api.get(isStaff ? "/applications" : "/applications/my");
        setApps(Array.isArray(appRes.data) ? appRes.data.slice(0, 5) : []);
      }
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load dashboard overview."));
    } finally {
      setLoading(false);
    }
  }, [isStaff]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const upcomingInterviews = stats?.upcomingInterviews || [];
  const recentActivities = stats?.recentActivities || [];
  const pipelineBreakdown = stats?.pipelineBreakdown || [];
  const monthlyTrend = stats?.monthlyTrend || [];

  return (
    <AppShell>
      {/* Welcome Banner */}
      <div className="mb-6 flex flex-col justify-between gap-4 rounded-panel border border-line bg-surface p-6 shadow-card lg:flex-row lg:items-center">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-brand">
            {isStaff ? "Recruitment Overview" : "Candidate Overview"}
          </div>
          <h1 className="mt-2 font-heading text-2xl font-bold tracking-tight text-navy sm:text-[26px]">
            {getGreeting()}, {user?.name?.split(" ")[0] || "there"}
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            {isStaff
              ? "Monitor open positions, candidate flow, and upcoming interview schedules."
              : "Track your active applications, interview schedule, and discover open positions."}
          </p>
        </div>

        {/* Quick Actions */}
        <div className="flex flex-wrap items-center gap-2.5">
          {isStaff ? (
            <>
              <Button
                variant="secondary"
                onClick={() => navigate("/candidates")}
              >
                <UserCheck className="h-4 w-4" />
                Candidate Directory
              </Button>
              <Button
                variant="secondary"
                onClick={() => navigate("/interviews")}
              >
                <CalendarDays className="h-4 w-4" />
                Schedule Interview
              </Button>
              <Button onClick={() => navigate("/job/new")}>
                <Plus className="h-4 w-4" />
                Post New Job
              </Button>
            </>
          ) : (
            <>
              <Button variant="secondary" onClick={() => navigate("/profile")}>
                <FileText className="h-4 w-4" />
                Update Resume
              </Button>
              <Button onClick={() => navigate("/jobs")}>
                Explore Open Roles
                <ArrowUpRight className="h-4 w-4" />
              </Button>
            </>
          )}
        </div>
      </div>

      {error ? (
        <ErrorState description={error} onRetry={loadDashboard} />
      ) : loading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-28 rounded-card" />
            ))}
          </div>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <Skeleton className="h-72 rounded-card" />
            <Skeleton className="h-72 rounded-card" />
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* KPI Metrics */}
          {isStaff ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <MetricCard
                icon={BriefcaseBusiness}
                label="Total Jobs"
                value={stats?.jobs ?? 0}
                sublabel={`${stats?.openJobs ?? stats?.jobs ?? 0} open`}
                accent="navy"
                onClick={() => navigate("/jobs")}
              />
              <MetricCard
                icon={Users}
                label="Total Candidates"
                value={stats?.candidates ?? 0}
                sublabel="Registered"
                accent="indigo"
                onClick={() => navigate("/candidates")}
              />
              <MetricCard
                icon={FileText}
                label="Total Applications"
                value={stats?.applications ?? 0}
                sublabel="All time"
                accent="lavender"
                onClick={() => navigate("/applications")}
              />
              <MetricCard
                icon={CheckCircle2}
                label="Shortlisted"
                value={stats?.shortlisted ?? 0}
                sublabel={`${stats?.hired ?? 0} hired`}
                accent="teal"
                onClick={() => navigate("/applications?status=Shortlisted")}
              />
              <MetricCard
                icon={CalendarDays}
                label="Interviews Scheduled"
                value={stats?.interviews ?? 0}
                sublabel={`${stats?.totalInterviews ?? stats?.interviews ?? 0} total`}
                accent="amber"
                onClick={() => navigate("/interviews")}
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <MetricCard
                icon={FileText}
                label="My Applications"
                value={stats?.applications ?? 0}
                sublabel="Submitted"
                accent="indigo"
                onClick={() => navigate("/applications")}
              />
              <MetricCard
                icon={CheckCircle2}
                label="Shortlisted"
                value={stats?.shortlisted ?? 0}
                sublabel="Advancing"
                accent="teal"
              />
              <MetricCard
                icon={CalendarDays}
                label="Upcoming Interviews"
                value={stats?.interviews ?? 0}
                sublabel="Pending"
                accent="amber"
                onClick={() => navigate("/interviews")}
              />
              <MetricCard
                icon={BriefcaseBusiness}
                label="Open Positions"
                value={stats?.openJobs ?? jobs.length}
                sublabel="Available now"
                accent="navy"
                onClick={() => navigate("/jobs")}
              />
            </div>
          )}

          {/* Charts Row */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <PipelineBreakdownChart data={pipelineBreakdown} />
            {isStaff ? (
              <MonthlyActivityChart data={monthlyTrend} />
            ) : (
              <Card>
                <CardHeader
                  title="Latest Open Opportunities"
                  subtitle="Recently published roles accepting applications"
                  action={
                    <Link
                      to="/jobs"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
                    >
                      View all <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  }
                />
                {jobs.length === 0 ? (
                  <EmptyState
                    icon={BriefcaseBusiness}
                    title="No open roles right now"
                    description="Check back soon for new opportunities."
                  />
                ) : (
                  <div className="divide-y divide-line-subtle">
                    {jobs.slice(0, 4).map((job) => (
                      <Link
                        key={job._id}
                        to={`/jobs/${job._id}`}
                        className="flex items-center justify-between gap-3 py-3 transition-colors hover:bg-canvas/60 rounded-lg px-2 -mx-2"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-ink">
                            {job.title}
                          </p>
                          <p className="mt-0.5 flex items-center gap-2 text-xs text-ink-muted">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3 w-3" />
                              {job.location || "Remote"}
                            </span>
                            <span>·</span>
                            <span>{job.type}</span>
                          </p>
                        </div>
                        <span className="shrink-0 text-xs font-semibold text-brand">
                          {job.salary || "View"}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </Card>
            )}
          </div>

          {/* Operational Lists: Recent Applications, Upcoming Interviews, Recent Activities */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            {/* Recent Applications */}
            <Card>
              <CardHeader
                title={isStaff ? "Recent Applications" : "My Recent Applications"}
                subtitle="Latest candidate submissions"
                action={
                  <Link
                    to="/applications"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
                  >
                    View all <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                }
              />
              {apps.length === 0 ? (
                <EmptyState
                  icon={FileText}
                  title="No applications yet"
                  description={
                    isStaff
                      ? "Applications will appear here as candidates apply."
                      : "Apply to an open role to start tracking your progress."
                  }
                />
              ) : (
                <div className="divide-y divide-line-subtle">
                  {apps.slice(0, 5).map((app) => (
                    <div
                      key={app._id}
                      className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-xs font-bold text-brand">
                          {getInitials(app.candidate?.name || user?.name)}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-ink">
                            {isStaff
                              ? app.candidate?.name || "Candidate"
                              : app.job?.title || "Position"}
                          </p>
                          <p className="truncate text-xs text-ink-muted">
                            {isStaff
                              ? app.job?.title || "Position"
                              : formatDate(app.appliedAt || app.createdAt)}
                          </p>
                        </div>
                      </div>
                      <StatusBadge status={app.status} />
                    </div>
                  ))}
                </div>
              )}
            </Card>

            {/* Upcoming Interviews */}
            <Card>
              <CardHeader
                title="Upcoming Interviews"
                subtitle="Pending scheduled conversations"
                action={
                  <Link
                    to="/interviews"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
                  >
                    Calendar <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                }
              />
              {upcomingInterviews.length === 0 ? (
                <EmptyState
                  icon={CalendarDays}
                  title="No pending interviews"
                  description="Scheduled interviews will appear here."
                />
              ) : (
                <div className="space-y-3">
                  {upcomingInterviews.map((iv) => (
                    <div
                      key={iv._id}
                      className="rounded-control border border-line bg-canvas/60 p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-ink">
                            {iv.application?.job?.title || "Interview"}
                          </p>
                          <p className="truncate text-xs text-ink-muted">
                            {isStaff
                              ? iv.application?.candidate?.name || "Candidate"
                              : iv.mode}
                          </p>
                        </div>
                        <StatusBadge status={iv.result || "Pending"} />
                      </div>
                      <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs text-ink-muted tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <CalendarDays className="h-3.5 w-3.5 text-brand" />
                          {iv.date}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock3 className="h-3.5 w-3.5 text-brand" />
                          {iv.time}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Video className="h-3.5 w-3.5 text-brand" />
                          {iv.mode}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            {/* Recent Activities */}
            <Card>
              <CardHeader
                title="Recent Activity"
                subtitle="Real-time hiring workspace log"
              />
              {recentActivities.length === 0 ? (
                <EmptyState
                  icon={ShieldCheck}
                  title="No recent activity"
                  description="Events appear as jobs, applications, and interviews are updated."
                />
              ) : (
                <div className="space-y-4">
                  {recentActivities.slice(0, 6).map((act) => (
                    <div key={act.id} className="flex items-start gap-3">
                      <div className="mt-1 h-2 w-2 shrink-0 rounded-full bg-brand" />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold leading-snug text-ink">
                          {act.title}
                        </p>
                        <p className="mt-0.5 text-[11px] text-ink-muted">
                          {act.meta} · {formatRelativeTime(act.timestamp)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}
    </AppShell>
  );
}
