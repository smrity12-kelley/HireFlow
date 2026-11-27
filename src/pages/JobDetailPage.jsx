import React, { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Building2,
  Calendar,
  CheckCircle2,
  Clock3,
  GraduationCap,
  MapPin,
  Pencil,
  Send,
  Users,
} from "lucide-react";
import { AppShell } from "../components/layout/AppShell";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { SkillTag, StatusBadge } from "../components/ui/Badge";
import { ErrorState, Skeleton } from "../components/ui/DataDisplay";
import { TextareaField } from "../components/ui/FormFields";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api, formatDate, getErrorMessage } from "../lib/api";

export function JobDetailPage() {
  const { id } = useParams();
  const { isStaff } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [job, setJob] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [coverLetter, setCoverLetter] = useState("");
  const [applying, setApplying] = useState(false);

  const loadJob = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get(`/jobs/${id}`);
      setJob(data);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load job details."));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadJob();
  }, [loadJob]);

  const handleApply = async (e) => {
    e.preventDefault();
    setApplying(true);
    try {
      await api.post("/applications", { jobId: id, coverLetter });
      toast.success(
        "Application submitted",
        `Your application for ${job.title} has been received.`
      );
      loadJob();
    } catch (err) {
      toast.error("Unable to apply", getErrorMessage(err));
    } finally {
      setApplying(false);
    }
  };

  const handleStatusChange = async (nextStatus) => {
    try {
      await api.put(`/jobs/${id}`, { status: nextStatus });
      setJob((prev) => ({ ...prev, status: nextStatus }));
      toast.success("Status updated", `Job marked as ${nextStatus}.`);
    } catch (err) {
      toast.error("Update failed", getErrorMessage(err));
    }
  };

  return (
    <AppShell>
      <div className="mb-4">
        <Link
          to="/jobs"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted hover:text-brand"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to all jobs
        </Link>
      </div>

      {error ? (
        <ErrorState description={error} onRetry={loadJob} />
      ) : loading || !job ? (
        <div className="space-y-4">
          <Skeleton className="h-36 rounded-panel" />
          <Skeleton className="h-80 rounded-card" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Header Hero Card */}
          <Card padding="p-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex items-start gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-card bg-brand-soft text-brand">
                  <Building2 className="h-7 w-7" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <StatusBadge status={job.status || "open"} />
                    {job.createdBy?.name && (
                      <span className="text-xs text-ink-muted">
                        Posted by {job.createdBy.name}
                      </span>
                    )}
                  </div>
                  <h1 className="mt-2 font-heading text-2xl font-bold text-navy sm:text-3xl">
                    {job.title}
                  </h1>
                  <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-ink-muted">
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5" />
                      {job.location || "Remote"}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock3 className="h-3.5 w-3.5" />
                      {job.type || "Full-time"}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <GraduationCap className="h-3.5 w-3.5" />
                      {job.experience || "Flexible experience"}
                    </span>
                    {job.deadline && (
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5" />
                        Closes {formatDate(job.deadline)}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {isStaff && (
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={job.status || "open"}
                    onChange={(e) => handleStatusChange(e.target.value)}
                    className="h-10 rounded-control border border-line bg-white px-3 text-sm font-medium text-ink focus:border-brand focus:outline-none"
                  >
                    <option value="open">Status: Open</option>
                    <option value="paused">Status: Paused</option>
                    <option value="closed">Status: Closed</option>
                  </select>
                  <Button
                    variant="secondary"
                    onClick={() => navigate(`/job/edit/${job._id}`)}
                  >
                    <Pencil className="h-4 w-4" />
                    Edit Job
                  </Button>
                </div>
              )}
            </div>
          </Card>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Description & Skills */}
            <Card className="lg:col-span-8" padding="p-6">
              <h2 className="font-heading text-lg font-bold text-navy">
                About the role
              </h2>
              <div className="mt-3 whitespace-pre-wrap text-sm leading-7 text-ink-muted">
                {job.description}
              </div>

              {Array.isArray(job.skills) && job.skills.length > 0 && (
                <div className="mt-8 border-t border-line-subtle pt-6">
                  <h3 className="font-heading text-base font-bold text-navy">
                    Skills & Requirements
                  </h3>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {job.skills.map((skill) => (
                      <SkillTag key={skill}>{skill}</SkillTag>
                    ))}
                  </div>
                </div>
              )}
            </Card>

            {/* Right Action Panel */}
            <aside className="lg:col-span-4">
              <Card className="sticky top-24" padding="p-6">
                <p className="text-[11px] font-bold uppercase tracking-widest text-brand">
                  Compensation
                </p>
                <p className="mt-1.5 font-heading text-2xl font-bold text-navy">
                  {job.salary || "Competitive"}
                </p>
                {job.deadline && (
                  <p className="mt-1 text-xs text-ink-muted">
                    Application deadline:{" "}
                    <strong className="text-ink">{formatDate(job.deadline)}</strong>
                  </p>
                )}

                <hr className="my-5 border-line-subtle" />

                {isStaff ? (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between rounded-control border border-line bg-canvas p-3.5">
                      <span className="flex items-center gap-2 text-sm font-medium text-ink">
                        <Users className="h-4 w-4 text-brand" />
                        Total Applicants
                      </span>
                      <span className="text-lg font-bold text-navy tabular-nums">
                        {job.applicantCount ?? 0}
                      </span>
                    </div>
                    <Button
                      className="w-full"
                      onClick={() =>
                        navigate(`/applications?jobId=${job._id}`)
                      }
                    >
                      View Applicants
                    </Button>
                  </div>
                ) : job.myApplication ? (
                  <div className="rounded-control border border-status-successBorder bg-status-successBg p-4">
                    <div className="flex items-center gap-2 text-sm font-semibold text-status-success">
                      <CheckCircle2 className="h-4 w-4" />
                      Application Submitted
                    </div>
                    <p className="mt-1.5 text-xs text-ink-muted">
                      Current status:{" "}
                      <strong className="text-ink">
                        {job.myApplication.status}
                      </strong>
                    </p>
                    <Button
                      variant="secondary"
                      size="sm"
                      className="mt-3 w-full"
                      onClick={() => navigate("/applications")}
                    >
                      Track my application
                    </Button>
                  </div>
                ) : job.status && job.status !== "open" ? (
                  <div className="rounded-control border border-line bg-canvas p-4 text-sm text-ink-muted">
                    This position is currently{" "}
                    <strong className="capitalize text-ink">{job.status}</strong>{" "}
                    and not accepting new applications.
                  </div>
                ) : (
                  <form onSubmit={handleApply} className="space-y-4">
                    <div>
                      <h3 className="font-heading text-base font-bold text-navy">
                        Apply for this role
                      </h3>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        Your profile and uploaded resume will be shared with the
                        hiring team.
                      </p>
                    </div>
                    <TextareaField
                      label="Cover letter"
                      hint="Optional"
                      rows={5}
                      value={coverLetter}
                      onChange={(e) => setCoverLetter(e.target.value)}
                      placeholder="Briefly share why you're a strong match for this role..."
                    />
                    <Button type="submit" loading={applying} className="w-full">
                      <Send className="h-4 w-4" />
                      Submit Application
                    </Button>
                  </form>
                )}
              </Card>
            </aside>
          </div>
        </div>
      )}
    </AppShell>
  );
}
