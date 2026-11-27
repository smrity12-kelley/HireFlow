import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  CalendarPlus,
  CheckCircle2,
  ExternalLink,
  Eye,
  FileText,
  Kanban,
  List,
  Mail,
  UserCheck,
  Users,
  XCircle,
} from "lucide-react";
import { AppShell, PageHeader } from "../components/layout/AppShell";
import { Button } from "../components/ui/Button";
import { SkillTag, StatusBadge } from "../components/ui/Badge";
import { ConfirmDialog, Modal } from "../components/ui/Modal";
import {
  DataTable,
  EmptyState,
  ErrorState,
  FilterBar,
  FilterSelect,
  Pagination,
  TableSkeleton,
} from "../components/ui/DataDisplay";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import {
  api,
  APPLICATION_STATUSES,
  formatDate,
  getAssetUrl,
  getErrorMessage,
  getInitials,
} from "../lib/api";

const PAGE_SIZE = 10;

export function ApplicationsPage() {
  const { user, isStaff } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [searchParams] = useSearchParams();

  const [items, setItems] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [viewMode, setViewMode] = useState("table");
  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [statusFilter, setStatusFilter] = useState(
    searchParams.get("status") || ""
  );
  const [jobFilter, setJobFilter] = useState(searchParams.get("jobId") || "");
  const [page, setPage] = useState(1);

  const [detailApp, setDetailApp] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);

  useEffect(() => {
    const q = searchParams.get("search");
    const st = searchParams.get("status");
    const jid = searchParams.get("jobId");
    if (q !== null) setSearch(q);
    if (st !== null) setStatusFilter(st);
    if (jid !== null) setJobFilter(jid);
  }, [searchParams]);

  const loadApplications = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const endpoint = isStaff ? "/applications" : "/applications/my";
      const requests = [api.get(endpoint)];
      if (isStaff) {
        requests.push(api.get("/jobs", { params: { status: "all" } }));
      }
      const [appRes, jobsRes] = await Promise.all(requests);
      setItems(Array.isArray(appRes.data) ? appRes.data : []);
      if (jobsRes) {
        setJobs(Array.isArray(jobsRes.data) ? jobsRes.data : []);
      }
    } catch (err) {
      setError(getErrorMessage(err, "Unable to fetch applications."));
    } finally {
      setLoading(false);
    }
  }, [isStaff]);

  useEffect(() => {
    loadApplications();
  }, [loadApplications]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((a) => {
      if (statusFilter && a.status !== statusFilter) return false;
      if (jobFilter && String(a.job?._id) !== String(jobFilter)) return false;
      if (q) {
        const hay = [
          a.candidate?.name,
          a.candidate?.email,
          a.job?.title,
          a.job?.location,
          a.status,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, search, statusFilter, jobFilter]);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, jobFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = useMemo(
    () => filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [filtered, page]
  );

  const openDetail = async (app) => {
    setDetailApp(app);
    setDetailLoading(true);
    try {
      const { data } = await api.get(`/applications/${app._id}`);
      setDetailApp(data);
    } catch {
      // Fallback to list row data if detail endpoint isn't available
    } finally {
      setDetailLoading(false);
    }
  };

  const updateStatus = async (appId, status) => {
    setUpdatingId(appId);
    try {
      await api.put(`/applications/${appId}/status`, { status });
      toast.success("Status updated", `Application moved to ${status}.`);
      setItems((prev) =>
        prev.map((a) => (a._id === appId ? { ...a, status } : a))
      );
      if (detailApp?._id === appId) {
        setDetailApp((prev) => (prev ? { ...prev, status } : prev));
      }
      setRejectTarget(null);
    } catch (err) {
      toast.error("Status update failed", getErrorMessage(err));
    } finally {
      setUpdatingId(null);
    }
  };

  const hasFilters = Boolean(search || statusFilter || jobFilter);

  const columns = [
    ...(isStaff
      ? [
          {
            key: "candidate",
            label: "Candidate",
            render: (a) => (
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-xs font-bold text-brand">
                  {getInitials(a.candidate?.name)}
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-navy">
                    {a.candidate?.name || "Candidate"}
                  </p>
                  <p className="text-xs text-ink-muted">
                    {a.candidate?.email || ""}
                  </p>
                </div>
              </div>
            ),
          },
        ]
      : []),
    {
      key: "job",
      label: "Position",
      render: (a) => (
        <div>
          <p className="font-semibold text-ink">{a.job?.title || "Position"}</p>
          <p className="text-xs text-ink-muted">
            {a.job?.location || "Remote"}
            {a.job?.type ? ` · ${a.job.type}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "appliedAt",
      label: "Applied",
      render: (a) => (
        <span className="text-xs text-ink-muted tabular-nums">
          {formatDate(a.appliedAt || a.createdAt)}
        </span>
      ),
    },
    {
      key: "status",
      label: "Stage",
      render: (a) => <StatusBadge status={a.status} />,
    },
    {
      key: "actions",
      label: isStaff ? "Manage" : "Details",
      render: (a) => (
        <div
          className="flex flex-wrap items-center gap-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          <Button variant="secondary" size="sm" onClick={() => openDetail(a)}>
            <Eye className="h-3.5 w-3.5" />
            View
          </Button>
          {isStaff && (
            <>
              <select
                aria-label="Update stage"
                value={a.status}
                disabled={updatingId === a._id}
                onChange={(e) => updateStatus(a._id, e.target.value)}
                className="h-8 rounded-lg border border-line bg-white px-2 text-xs font-medium text-ink focus:border-brand focus:outline-none"
              >
                {APPLICATION_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
              {a.status !== "Shortlisted" && a.status !== "Hired" && (
                <Button
                  variant="success"
                  size="sm"
                  disabled={updatingId === a._id}
                  onClick={() => updateStatus(a._id, "Shortlisted")}
                  title="Shortlist candidate"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                </Button>
              )}
              {a.status !== "Rejected" && (
                <Button
                  variant="danger"
                  size="sm"
                  disabled={updatingId === a._id}
                  onClick={() => setRejectTarget(a)}
                  title="Reject application"
                >
                  <XCircle className="h-3.5 w-3.5" />
                </Button>
              )}
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <AppShell>
      <PageHeader
        kicker="Hiring Pipeline"
        title={isStaff ? "Candidate Applications" : "My Applications"}
        description={
          isStaff
            ? "Review submissions, shortlist talent, and advance candidates through hiring stages."
            : "Track every application from initial submission through interview and offer."
        }
        action={
          isStaff && (
            <div className="inline-flex rounded-control border border-line bg-white p-1">
              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  viewMode === "table"
                    ? "bg-navy text-white"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                <List className="h-3.5 w-3.5" />
                Table
              </button>
              <button
                type="button"
                onClick={() => setViewMode("pipeline")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  viewMode === "pipeline"
                    ? "bg-navy text-white"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                <Kanban className="h-3.5 w-3.5" />
                Pipeline
              </button>
            </div>
          )
        }
      />

      <div className="space-y-5">
        <FilterBar
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder={
            isStaff
              ? "Search by candidate name, email, or job title..."
              : "Search your applications by role or location..."
          }
          hasActiveFilters={hasFilters}
          onReset={() => {
            setSearch("");
            setStatusFilter("");
            setJobFilter("");
          }}
        >
          <FilterSelect value={statusFilter} onChange={setStatusFilter}>
            <option value="">All stages</option>
            {APPLICATION_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </FilterSelect>
          {isStaff && jobs.length > 0 && (
            <FilterSelect value={jobFilter} onChange={setJobFilter}>
              <option value="">All positions</option>
              {jobs.map((j) => (
                <option key={j._id} value={j._id}>
                  {j.title}
                </option>
              ))}
            </FilterSelect>
          )}
        </FilterBar>

        <div className="flex items-center justify-between text-xs text-ink-muted">
          <span>
            <strong className="font-semibold text-ink tabular-nums">
              {filtered.length}
            </strong>{" "}
            {filtered.length === 1 ? "application" : "applications"}
          </span>
        </div>

        {error ? (
          <ErrorState description={error} onRetry={loadApplications} />
        ) : loading ? (
          <TableSkeleton rows={6} />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No applications found"
            description={
              hasFilters
                ? "Try clearing your filters."
                : isStaff
                ? "Applications will appear here when candidates apply to your open jobs."
                : "You haven't applied to any roles yet."
            }
            action={
              !isStaff && (
                <Button onClick={() => navigate("/jobs")}>
                  Browse Open Jobs
                </Button>
              )
            }
          />
        ) : viewMode === "pipeline" && isStaff ? (
          /* Kanban Pipeline Board */
          <div className="flex gap-4 overflow-x-auto pb-4">
            {APPLICATION_STATUSES.map((stage) => {
              const stageApps = filtered.filter((a) => a.status === stage);
              return (
                <div
                  key={stage}
                  className="flex w-72 shrink-0 flex-col rounded-card border border-line bg-surface shadow-card"
                >
                  <div className="flex items-center justify-between border-b border-line px-3.5 py-3">
                    <StatusBadge status={stage} />
                    <span className="rounded-full bg-canvas px-2 py-0.5 text-xs font-bold text-ink tabular-nums">
                      {stageApps.length}
                    </span>
                  </div>
                  <div className="flex-1 space-y-2.5 p-3">
                    {stageApps.length === 0 ? (
                      <p className="py-6 text-center text-xs text-ink-subtle">
                        No candidates
                      </p>
                    ) : (
                      stageApps.map((app) => (
                        <div
                          key={app._id}
                          onClick={() => openDetail(app)}
                          className="cursor-pointer rounded-control border border-line bg-canvas/50 p-3 transition-all hover:border-brand/40 hover:bg-white hover:shadow-sm"
                        >
                          <div className="flex items-center gap-2.5">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-[11px] font-bold text-brand">
                              {getInitials(app.candidate?.name)}
                            </div>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-navy">
                                {app.candidate?.name || "Candidate"}
                              </p>
                              <p className="truncate text-xs text-ink-muted">
                                {app.job?.title || "Position"}
                              </p>
                            </div>
                          </div>
                          <div
                            className="mt-3 flex items-center justify-between gap-2 border-t border-line-subtle pt-2.5"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <span className="text-[11px] text-ink-subtle tabular-nums">
                              {formatDate(app.appliedAt || app.createdAt)}
                            </span>
                            <select
                              aria-label="Move stage"
                              value={app.status}
                              onChange={(e) =>
                                updateStatus(app._id, e.target.value)
                              }
                              className="h-7 rounded border border-line bg-white px-1.5 text-[11px] font-medium text-ink"
                            >
                              {APPLICATION_STATUSES.map((s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <>
            <DataTable
              columns={columns}
              data={paged}
              onRowClick={openDetail}
            />
            <Pagination
              page={page}
              totalPages={totalPages}
              totalItems={filtered.length}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
            />
          </>
        )}
      </div>

      {/* Application Detail Modal */}
      <Modal
        open={Boolean(detailApp)}
        onClose={() => setDetailApp(null)}
        title={detailApp?.job?.title || "Application Details"}
        subtitle={
          detailApp
            ? `Submitted ${formatDate(detailApp.appliedAt || detailApp.createdAt)}`
            : ""
        }
        maxWidth="max-w-2xl"
        footer={
          detailApp && (
            <>
              <Button variant="secondary" onClick={() => setDetailApp(null)}>
                Close
              </Button>
              {isStaff && (
                <>
                  <Button
                    variant="secondary"
                    onClick={() => {
                      const appId = detailApp._id;
                      setDetailApp(null);
                      navigate(`/interviews?applicationId=${appId}`);
                    }}
                  >
                    <CalendarPlus className="h-4 w-4" />
                    Schedule Interview
                  </Button>
                  {detailApp.candidate?._id && (
                    <Button
                      onClick={() => {
                        const cid = detailApp.candidate._id;
                        setDetailApp(null);
                        navigate(`/candidates/${cid}`);
                      }}
                    >
                      <UserCheck className="h-4 w-4" />
                      Full Candidate Profile
                    </Button>
                  )}
                </>
              )}
            </>
          )
        }
      >
        {detailApp && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-line bg-canvas/70 p-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-brand-soft text-sm font-bold text-brand">
                  {getInitials(detailApp.candidate?.name || user?.name)}
                </div>
                <div>
                  <p className="font-heading text-base font-bold text-navy">
                    {detailApp.candidate?.name || user?.name}
                  </p>
                  <p className="flex items-center gap-1 text-xs text-ink-muted">
                    <Mail className="h-3.5 w-3.5" />
                    {detailApp.candidate?.email || user?.email}
                  </p>
                </div>
              </div>
              <StatusBadge status={detailApp.status} />
            </div>

            {isStaff && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-line p-3.5">
                <span className="text-xs font-semibold text-ink">
                  Update Pipeline Stage
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={detailApp.status}
                    onChange={(e) => updateStatus(detailApp._id, e.target.value)}
                    className="h-9 rounded-lg border border-line bg-white px-3 text-xs font-semibold text-ink"
                  >
                    {APPLICATION_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                  <Button
                    variant="success"
                    size="sm"
                    onClick={() => updateStatus(detailApp._id, "Shortlisted")}
                  >
                    Shortlist
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => setRejectTarget(detailApp)}
                  >
                    Reject
                  </Button>
                </div>
              </div>
            )}

            {/* Skills & Resume */}
            {(detailApp.candidate?.skills?.length > 0 ||
              detailApp.candidate?.resume) && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {detailApp.candidate?.skills?.length > 0 && (
                  <div className="rounded-control border border-line p-3.5">
                    <p className="mb-2 text-xs font-semibold text-ink-muted">
                      Candidate Skills
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {detailApp.candidate.skills.map((s) => (
                        <SkillTag key={s}>{s}</SkillTag>
                      ))}
                    </div>
                  </div>
                )}
                {detailApp.candidate?.resume && (
                  <div className="rounded-control border border-line p-3.5">
                    <p className="mb-2 text-xs font-semibold text-ink-muted">
                      Attached Resume
                    </p>
                    <a
                      href={getAssetUrl(detailApp.candidate.resume)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 text-sm font-semibold text-brand hover:underline"
                    >
                      <FileText className="h-4 w-4" />
                      Open Resume
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                )}
              </div>
            )}

            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                Cover Letter
              </h4>
              <div className="mt-2 rounded-control border border-line bg-canvas/50 p-3.5 text-sm leading-relaxed text-ink">
                {detailApp.coverLetter?.trim() ? (
                  detailApp.coverLetter
                ) : (
                  <span className="text-ink-subtle">
                    No cover letter was submitted with this application.
                  </span>
                )}
              </div>
            </div>

            {!detailLoading &&
              Array.isArray(detailApp.interviews) &&
              detailApp.interviews.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                    Linked Interviews
                  </h4>
                  <div className="mt-2 space-y-2">
                    {detailApp.interviews.map((iv) => (
                      <div
                        key={iv._id}
                        className="flex items-center justify-between rounded-control border border-line p-3 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-ink tabular-nums">
                            {iv.date} at {iv.time} ({iv.mode})
                          </p>
                          {iv.feedback && (
                            <p className="mt-0.5 text-ink-muted">
                              Feedback: {iv.feedback}
                            </p>
                          )}
                        </div>
                        <StatusBadge status={iv.result || "Pending"} />
                      </div>
                    ))}
                  </div>
                </div>
              )}

            {detailApp.job?._id && (
              <div className="text-right">
                <Link
                  to={`/jobs/${detailApp.job._id}`}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
                >
                  Open full job posting <ExternalLink className="h-3 w-3" />
                </Link>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Confirm Reject */}
      <ConfirmDialog
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        onConfirm={() => updateStatus(rejectTarget._id, "Rejected")}
        loading={updatingId === rejectTarget?._id}
        title="Reject this application?"
        description={`This will move ${
          rejectTarget?.candidate?.name || "this candidate"
        }'s application for ${
          rejectTarget?.job?.title || "the role"
        } to Rejected.`}
        confirmLabel="Reject application"
      />
    </AppShell>
  );
}
