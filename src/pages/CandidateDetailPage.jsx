import React, { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  BriefcaseBusiness,
  CalendarDays,
  Clock3,
  ExternalLink,
  FileText,
  GraduationCap,
  Mail,
  Phone,
  Video,
} from "lucide-react";
import { AppShell } from "../components/layout/AppShell";
import { Card, CardHeader } from "../components/ui/Card";
import { RoleBadge, SkillTag, StatusBadge } from "../components/ui/Badge";
import { EmptyState, ErrorState, Skeleton } from "../components/ui/DataDisplay";
import { useToast } from "../context/ToastContext";
import {
  api,
  APPLICATION_STATUSES,
  formatDate,
  getErrorMessage,
  getInitials,
  openProtectedFile,
} from "../lib/api";

export function CandidateDetailPage() {
  const { id } = useParams();
  const toast = useToast();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadCandidate = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.get(`/candidates/${id}`);
      setData(res.data);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load candidate profile."));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadCandidate();
  }, [loadCandidate]);

  const handleStatusUpdate = async (appId, status) => {
    try {
      await api.put(`/applications/${appId}/status`, { status });
      toast.success("Application updated", `Status moved to ${status}.`);
      loadCandidate();
    } catch (err) {
      toast.error("Update failed", getErrorMessage(err));
    }
  };

  const candidate = data?.candidate;
  const applications = data?.applications || [];
  const interviews = data?.interviews || [];

  return (
    <AppShell>
      <div className="mb-4">
        <Link
          to="/candidates"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted hover:text-brand"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Candidate Directory
        </Link>
      </div>

      {error ? (
        <ErrorState description={error} onRetry={loadCandidate} />
      ) : loading || !candidate ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Skeleton className="h-80 rounded-card lg:col-span-4" />
          <Skeleton className="h-96 rounded-card lg:col-span-8" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Profile Sidebar */}
          <aside className="space-y-5 lg:col-span-4">
            <Card padding="p-0 overflow-hidden">
              <div className="h-20 bg-navy" />
              <div className="px-6 pb-6">
                <div className="-mt-10 flex h-20 w-20 items-center justify-center rounded-panel border-4 border-white bg-brand-soft font-heading text-2xl font-extrabold text-brand shadow-sm">
                  {getInitials(candidate.name)}
                </div>
                <div className="mt-3">
                  <h1 className="font-heading text-xl font-bold text-navy">
                    {candidate.name}
                  </h1>
                  <p className="text-sm text-ink-muted">{candidate.email}</p>
                  <div className="mt-2.5">
                    <RoleBadge role={candidate.role} />
                  </div>
                </div>

                <div className="mt-5 space-y-2.5 border-t border-line-subtle pt-4 text-sm text-ink-muted">
                  <div className="flex items-center gap-2.5">
                    <Mail className="h-4 w-4 text-ink-subtle" />
                    <span className="truncate">{candidate.email}</span>
                  </div>
                  {candidate.phone && (
                    <div className="flex items-center gap-2.5">
                      <Phone className="h-4 w-4 text-ink-subtle" />
                      <span>{candidate.phone}</span>
                    </div>
                  )}
                  {candidate.education && (
                    <div className="flex items-center gap-2.5">
                      <GraduationCap className="h-4 w-4 text-ink-subtle" />
                      <span>{candidate.education}</span>
                    </div>
                  )}
                  {candidate.experience && (
                    <div className="flex items-center gap-2.5">
                      <BriefcaseBusiness className="h-4 w-4 text-ink-subtle" />
                      <span>{candidate.experience}</span>
                    </div>
                  )}
                </div>

                <div className="mt-5 border-t border-line-subtle pt-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                    Skills
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {Array.isArray(candidate.skills) &&
                    candidate.skills.length > 0 ? (
                      candidate.skills.map((skill) => (
                        <SkillTag key={skill}>{skill}</SkillTag>
                      ))
                    ) : (
                      <span className="text-xs text-ink-subtle">
                        No skills listed yet
                      </span>
                    )}
                  </div>
                </div>

                {(candidate.companies?.length > 0 ||
                  candidate.certifications?.length > 0 ||
                  candidate.projects?.length > 0) && (
                  <div className="mt-5 space-y-3 border-t border-line-subtle pt-4 text-xs">
                    {candidate.companies?.length > 0 && (
                      <div>
                        <p className="font-semibold uppercase tracking-wider text-ink-muted">
                          Previous Companies
                        </p>
                        <p className="mt-1 text-ink">
                          {candidate.companies.join(", ")}
                        </p>
                      </div>
                    )}
                    {candidate.certifications?.length > 0 && (
                      <div>
                        <p className="font-semibold uppercase tracking-wider text-ink-muted">
                          Certifications
                        </p>
                        <p className="mt-1 text-ink">
                          {candidate.certifications.join(", ")}
                        </p>
                      </div>
                    )}
                    {candidate.projects?.length > 0 && (
                      <div>
                        <p className="font-semibold uppercase tracking-wider text-ink-muted">
                          Projects
                        </p>
                        <ul className="mt-1 list-disc space-y-1 pl-4 text-ink">
                          {candidate.projects.map((p, idx) => (
                            <li key={idx}>{p}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}

                <div className="mt-5 border-t border-line-subtle pt-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                    Resume
                  </p>
                  {candidate.resume ? (
                    <button
                      type="button"
                      onClick={() => openProtectedFile(candidate.resume).catch(() => {})}
                      className="mt-2.5 flex w-full items-center justify-between rounded-control border border-line bg-canvas px-3.5 py-2.5 text-sm font-semibold text-brand transition-colors hover:border-brand/40 hover:bg-brand-soft/40"
                    >
                      <span className="flex items-center gap-2">
                        <FileText className="h-4 w-4" />
                        Open Resume Document
                      </span>
                      <ExternalLink className="h-4 w-4" />
                    </button>
                  ) : (
                    <p className="mt-2 text-xs text-ink-subtle">
                      Candidate has not uploaded a resume yet.
                    </p>
                  )}
                </div>
              </div>
            </Card>
          </aside>

          {/* Main History Column */}
          <div className="space-y-6 lg:col-span-8">
            <Card>
              <CardHeader
                title="Application History"
                subtitle={`${applications.length} total submission${
                  applications.length === 1 ? "" : "s"
                }`}
              />
              {applications.length === 0 ? (
                <EmptyState
                  icon={FileText}
                  title="No applications yet"
                  description="This candidate has not applied to any positions."
                />
              ) : (
                <div className="divide-y divide-line-subtle">
                  {applications.map((app) => (
                    <div
                      key={app._id}
                      className="flex flex-col justify-between gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                    >
                      <div>
                        <Link
                          to={`/jobs/${app.job?._id}`}
                          className="font-heading text-base font-bold text-navy hover:text-brand"
                        >
                          {app.job?.title || "Position"}
                        </Link>
                        <p className="mt-0.5 text-xs text-ink-muted">
                          {app.job?.location || "Remote"} · Applied{" "}
                          {formatDate(app.appliedAt || app.createdAt)}
                        </p>
                        {app.coverLetter && (
                          <p className="mt-2 rounded-lg border border-line-subtle bg-canvas p-2.5 text-xs text-ink-muted">
                            “{app.coverLetter}”
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2.5">
                        <StatusBadge status={app.status} />
                        <select
                          aria-label="Update application status"
                          value={app.status}
                          onChange={(e) =>
                            handleStatusUpdate(app._id, e.target.value)
                          }
                          className="h-9 rounded-lg border border-line bg-white px-2.5 text-xs font-medium text-ink focus:border-brand focus:outline-none"
                        >
                          {APPLICATION_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card>
              <CardHeader
                title="Interview History"
                subtitle={`${interviews.length} interview${
                  interviews.length === 1 ? "" : "s"
                } recorded`}
              />
              {interviews.length === 0 ? (
                <EmptyState
                  icon={CalendarDays}
                  title="No interviews scheduled"
                  description="Scheduled and completed interviews for this candidate appear here."
                />
              ) : (
                <div className="space-y-3">
                  {interviews.map((iv) => (
                    <div
                      key={iv._id}
                      className="rounded-control border border-line bg-canvas/50 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-heading text-sm font-bold text-navy">
                          {iv.application?.job?.title || "Interview"}
                        </p>
                        <StatusBadge status={iv.result || "Pending"} />
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-ink-muted tabular-nums">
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
                      {iv.feedback && (
                        <p className="mt-2.5 border-t border-line-subtle pt-2.5 text-xs text-ink">
                          <strong className="text-ink-muted">Feedback: </strong>
                          {iv.feedback}
                        </p>
                      )}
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
