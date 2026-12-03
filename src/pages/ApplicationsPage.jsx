import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  CalendarPlus,
  CheckCircle2,
  ExternalLink,
  Eye,
  FileText,
  GripVertical,
  History,
  Kanban,
  List,
  Mail,
  MessageSquarePlus,
  Send,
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
  formatRelativeTime,
  getErrorMessage,
  getInitials,
  openProtectedFile,
  PIPELINE_STAGES,
} from "../lib/api";

const PAGE_SIZE = 10;
const CONFIRM_STAGES = ["Selected", "Rejected", "Hired"];

export function ApplicationsPage() {
  const { user, isStaff } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [searchParams] = useSearchParams();

  const [items, setItems] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [viewMode, setViewMode] = useState(isStaff ? "pipeline" : "table");
  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [statusFilter, setStatusFilter] = useState(
    searchParams.get("status") || ""
  );
  const [jobFilter, setJobFilter] = useState(searchParams.get("jobId") || "");
  const [skillFilter, setSkillFilter] = useState("");
  const [page, setPage] = useState(1);

  const [draggedId, setDraggedId] = useState(null);
  const [dragOverStage, setDragOverStage] = useState("");

  const [detailApp, setDetailApp] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [noteText, setNoteText] = useState("");
  const [savingNote, setSavingNote] = useState(false);

  const [confirmTransition, setConfirmTransition] = useState(null);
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
    const sk = skillFilter.trim().toLowerCase();
    return items.filter((a) => {
      if (statusFilter && a.status !== statusFilter) return false;
      if (jobFilter && String(a.job?._id) !== String(jobFilter)) return false;
      if (sk) {
        const skills = (a.candidate?.skills || []).join(" ").toLowerCase();
        if (!skills.includes(sk)) return false;
      }
      if (q) {
        const hay = [
          a.candidate?.name,
          a.candidate?.email,
          a.job?.title,
          a.job?.location,
          a.status,
          ...(a.candidate?.skills || []),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, search, statusFilter, jobFilter, skillFilter]);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, jobFilter, skillFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = useMemo(
    () => filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [filtered, page]
  );

  const openDetail = async (app) => {
    setDetailApp(app);
    setNoteText("");
    setDetailLoading(true);
    try {
      const { data } = await api.get(`/applications/${app._id}`);
      setDetailApp(data);
    } catch {
      // Fallback to row item
    } finally {
      setDetailLoading(false);
    }
  };

  const commitStatusUpdate = async (appId, status) => {
    setUpdatingId(appId);
    try {
      const { data } = await api.put(`/applications/${appId}/status`, {
        status,
      });
      toast.success("Pipeline updated", `Moved candidate to ${status}.`);
      setItems((prev) =>
        prev.map((a) =>
          a._id === appId ? { ...a, ...data, status: data.status || status } : a
        )
      );
      if (detailApp?._id === appId) {
        const detailRes = await api.get(`/applications/${appId}`);
        setDetailApp(detailRes.data);
      }
      setConfirmTransition(null);
    } catch (err) {
      toast.error("Status update failed", getErrorMessage(err));
    } finally {
      setUpdatingId(null);
    }
  };

  const requestStatusChange = (app, nextStatus) => {
    if (!app || app.status === nextStatus) return;
    if (CONFIRM_STAGES.includes(nextStatus)) {
      setConfirmTransition({ app, nextStatus });
    } else {
      commitStatusUpdate(app._id, nextStatus);
    }
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!detailApp || !noteText.trim()) return;
    setSavingNote(true);
    try {
      const { data } = await api.post(`/applications/${detailApp._id}/notes`, {
        text: noteText.trim(),
      });
      setDetailApp(data);
      setItems((prev) =>
        prev.map((a) =>
          a._id === detailApp._id ? { ...a, notes: data.notes } : a
        )
      );
      setNoteText("");
      toast.success("Note saved", "Internal recruiter note recorded.");
    } catch (err) {
      toast.error("Unable to save note", getErrorMessage(err));
    } finally {
      setSavingNote(false);
    }
  };

  const getStageForCard = (status) => {
    if (status === "Under Review") return "Screening";
    if (status === "Hired") return "Selected";
    return status;
  };

  const hasFilters = Boolean(search || statusFilter || jobFilter || skillFilter);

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
                onChange={(e) => requestStatusChange(a, e.target.value)}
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
                  onClick={() => requestStatusChange(a, "Shortlisted")}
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
                  onClick={() => requestStatusChange(a, "Rejected")}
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
        kicker="Recruitment Pipeline"
        title={isStaff ? "Kanban Pipeline & Applications" : "My Applications"}
        description={
          isStaff
            ? "Drag and drop candidates across hiring stages, log internal notes, and review stage history."
            : "Track every application from initial submission through interview and offer."
        }
        action={
          isStaff && (
            <div className="inline-flex rounded-control border border-line bg-white p-1">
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
                Kanban Board
              </button>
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
              ? "Search by candidate name, email, skill, or job title..."
              : "Search your applications by role or location..."
          }
          hasActiveFilters={hasFilters}
          onReset={() => {
            setSearch("");
            setStatusFilter("");
            setJobFilter("");
            setSkillFilter("");
          }}
        >
          {isStaff && (
            <input
              type="text"
              value={skillFilter}
              onChange={(e) => setSkillFilter(e.target.value)}
              placeholder="Filter skill..."
              className="h-10 w-full rounded-control border border-line bg-white px-3 text-sm text-ink placeholder:text-ink-subtle focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15 sm:w-36"
            />
          )}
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

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
          <span>
            <strong className="font-semibold text-ink tabular-nums">
              {filtered.length}
            </strong>{" "}
            {filtered.length === 1 ? "application" : "applications"}
          </span>
          {isStaff && viewMode === "pipeline" && (
            <span>Tip: Drag a candidate card to another column to move its stage.</span>
          )}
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
          /* Visual Drag-and-Drop Kanban Board */
          <div className="flex gap-4 overflow-x-auto pb-4">
            {PIPELINE_STAGES.map((stage) => {
              const stageApps = filtered.filter(
                (a) => getStageForCard(a.status) === stage
              );
              const isDropTarget = dragOverStage === stage;
              return (
                <div
                  key={stage}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (dragOverStage !== stage) setDragOverStage(stage);
                  }}
                  onDragLeave={() => {
                    if (dragOverStage === stage) setDragOverStage("");
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOverStage("");
                    const appId =
                      e.dataTransfer.getData("text/plain") || draggedId;
                    setDraggedId(null);
                    const targetApp = items.find((x) => x._id === appId);
                    if (targetApp) {
                      requestStatusChange(targetApp, stage);
                    }
                  }}
                  className={`flex w-72 shrink-0 flex-col rounded-card border bg-surface shadow-card transition-colors ${
                    isDropTarget
                      ? "border-brand ring-2 ring-brand/25"
                      : "border-line"
                  }`}
                >
                  <div className="flex items-center justify-between border-b border-line px-3.5 py-3">
                    <StatusBadge status={stage} />
                    <span className="rounded-full bg-canvas px-2 py-0.5 text-xs font-bold text-ink tabular-nums">
                      {stageApps.length}
                    </span>
                  </div>
                  <div className="flex-1 space-y-2.5 p-3 min-h-[180px]">
                    {stageApps.length === 0 ? (
                      <div className="flex h-28 items-center justify-center rounded-control border border-dashed border-line text-xs text-ink-subtle">
                        Drop candidate here
                      </div>
                    ) : (
                      stageApps.map((app) => (
                        <div
                          key={app._id}
                          draggable
                          onDragStart={(e) => {
                            setDraggedId(app._id);
                            e.dataTransfer.setData("text/plain", app._id);
                            e.dataTransfer.effectAllowed = "move";
                          }}
                          onDragEnd={() => {
                            setDraggedId(null);
                            setDragOverStage("");
                          }}
                          onClick={() => openDetail(app)}
                          className={`cursor-grab active:cursor-grabbing rounded-control border border-line bg-canvas/50 p-3 transition-all hover:border-brand/40 hover:bg-white hover:shadow-sm ${
                            draggedId === app._id ? "opacity-50" : ""
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-2.5">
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
                            <GripVertical className="h-4 w-4 shrink-0 text-ink-subtle" />
                          </div>

                          {Array.isArray(app.candidate?.skills) &&
                            app.candidate.skills.length > 0 && (
                              <div className="mt-2.5 flex flex-wrap gap-1">
                                {app.candidate.skills.slice(0, 2).map((sk) => (
                                  <span
                                    key={sk}
                                    className="rounded bg-white px-1.5 py-0.5 text-[10px] font-medium text-ink-muted border border-line-subtle"
                                  >
                                    {sk}
                                  </span>
                                ))}
                              </div>
                            )}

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
                              disabled={updatingId === app._id}
                              onChange={(e) =>
                                requestStatusChange(app, e.target.value)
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

      {/* Application Detail Modal with Recruiter Notes & Stage History */}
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
                    disabled={updatingId === detailApp._id}
                    onChange={(e) =>
                      requestStatusChange(detailApp, e.target.value)
                    }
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
                    disabled={updatingId === detailApp._id}
                    onClick={() =>
                      requestStatusChange(detailApp, "Shortlisted")
                    }
                  >
                    Shortlist
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    disabled={updatingId === detailApp._id}
                    onClick={() => requestStatusChange(detailApp, "Rejected")}
                  >
                    Reject
                  </Button>
                </div>
              </div>
            )}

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
                    <button
                      type="button"
                      onClick={() =>
                        openProtectedFile(detailApp.candidate.resume).catch(
                          () => toast.error("Unable to open resume")
                        )
                      }
                      className="inline-flex items-center gap-2 text-sm font-semibold text-brand hover:underline"
                    >
                      <FileText className="h-4 w-4" />
                      Open Resume
                      <ExternalLink className="h-3.5 w-3.5" />
                    </button>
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

            {/* Stage Transition History */}
            {!detailLoading &&
              Array.isArray(detailApp.stageHistory) &&
              detailApp.stageHistory.length > 0 && (
                <div>
                  <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-ink-muted">
                    <History className="h-3.5 w-3.5" />
                    Stage Transition History
                  </h4>
                  <div className="mt-2 space-y-2 rounded-control border border-line bg-canvas/40 p-3.5">
                    {[...detailApp.stageHistory].reverse().map((h, i) => (
                      <div
                        key={h._id || i}
                        className="flex items-start justify-between gap-3 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-ink">
                            {h.from ? `${h.from} → ${h.to}` : `Started at ${h.to}`}
                          </p>
                          <p className="text-[11px] text-ink-muted">
                            {h.changedByName || "System"}
                            {h.note ? ` · ${h.note}` : ""}
                          </p>
                        </div>
                        <span className="shrink-0 text-[11px] text-ink-subtle">
                          {formatRelativeTime(h.changedAt)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

            {/* Internal Recruiter Notes */}
            {isStaff && (
              <div>
                <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-ink-muted">
                  <MessageSquarePlus className="h-3.5 w-3.5" />
                  Internal Recruiter Notes
                </h4>
                <form onSubmit={handleAddNote} className="mt-2 flex gap-2">
                  <input
                    type="text"
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    placeholder="Add confidential hiring team note..."
                    className="h-9 flex-1 rounded-control border border-line bg-white px-3 text-xs text-ink placeholder:text-ink-subtle focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
                  />
                  <Button
                    type="submit"
                    size="sm"
                    loading={savingNote}
                    disabled={!noteText.trim()}
                  >
                    <Send className="h-3.5 w-3.5" />
                    Add Note
                  </Button>
                </form>

                {Array.isArray(detailApp.notes) && detailApp.notes.length > 0 && (
                  <div className="mt-2.5 space-y-2">
                    {[...detailApp.notes].reverse().map((n, idx) => (
                      <div
                        key={n._id || idx}
                        className="rounded-control border border-line bg-canvas/50 p-3 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-navy">
                            {n.authorName || "Recruiter"}
                          </span>
                          <span className="text-[11px] text-ink-subtle">
                            {formatRelativeTime(n.createdAt)}
                          </span>
                        </div>
                        <p className="mt-1 text-ink">{n.text}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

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
                          {iv.interviewerName && (
                            <p className="text-ink-muted">
                              Interviewer: {iv.interviewerName}
                            </p>
                          )}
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

      {/* Confirm Important Stage Transition (Selected / Rejected / Hired) */}
      <ConfirmDialog
        open={Boolean(confirmTransition)}
        onClose={() => setConfirmTransition(null)}
        onConfirm={() =>
          commitStatusUpdate(
            confirmTransition.app._id,
            confirmTransition.nextStatus
          )
        }
        loading={updatingId === confirmTransition?.app?._id}
        variant={
          confirmTransition?.nextStatus === "Rejected" ? "danger" : "primary"
        }
        title={`Move candidate to ${confirmTransition?.nextStatus}?`}
        description={`Confirm moving ${
          confirmTransition?.app?.candidate?.name || "this candidate"
        }'s application for ${
          confirmTransition?.app?.job?.title || "this role"
        } from "${confirmTransition?.app?.status}" to "${
          confirmTransition?.nextStatus
        }".`}
        confirmLabel={`Confirm ${confirmTransition?.nextStatus}`}
      />
    </AppShell>
  );
}
