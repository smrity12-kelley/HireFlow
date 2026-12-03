import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowUpRight,
  BriefcaseBusiness,
  Building2,
  Clock3,
  MapPin,
  Pencil,
  Plus,
  Trash2,
  Users,
} from "lucide-react";
import { AppShell, PageHeader } from "../components/layout/AppShell";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { SkillTag, StatusBadge } from "../components/ui/Badge";
import { ConfirmDialog } from "../components/ui/Modal";
import {
  CardGridSkeleton,
  EmptyState,
  ErrorState,
  FilterBar,
  FilterSelect,
  Pagination,
} from "../components/ui/DataDisplay";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import {
  api,
  formatDate,
  getErrorMessage,
  JOB_STATUSES,
  JOB_TYPES,
} from "../lib/api";

const PAGE_SIZE = 6;

export function JobsPage() {
  const { isStaff } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [searchParams] = useSearchParams();

  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [locationFilter, setLocationFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState(isStaff ? "all" : "open");
  const [page, setPage] = useState(1);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const q = searchParams.get("search");
    if (q !== null) setSearch(q);
  }, [searchParams]);

  const loadJobs = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/jobs", {
        params: {
          search: search.trim(),
          location: locationFilter.trim(),
          type: typeFilter,
          status: isStaff ? statusFilter : "open",
          includeCounts: "true",
        },
      });
      setJobs(Array.isArray(data) ? data : data.items || []);
      setPage(1);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to fetch job listings."));
    } finally {
      setLoading(false);
    }
  }, [search, locationFilter, typeFilter, statusFilter, isStaff]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadJobs();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadJobs]);

  const totalPages = Math.max(1, Math.ceil(jobs.length / PAGE_SIZE));
  const pagedJobs = useMemo(
    () => jobs.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [jobs, page]
  );

  const handleStatusChange = async (jobId, nextStatus) => {
    try {
      await api.put(`/jobs/${jobId}`, { status: nextStatus });
      toast.success("Job status updated", `Position marked as ${nextStatus}.`);
      setJobs((prev) =>
        prev.map((j) => (j._id === jobId ? { ...j, status: nextStatus } : j))
      );
    } catch (err) {
      toast.error("Update failed", getErrorMessage(err));
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/jobs/${deleteTarget._id}`);
      toast.success("Position deleted", `"${deleteTarget.title}" was removed.`);
      setDeleteTarget(null);
      loadJobs();
    } catch (err) {
      toast.error("Delete failed", getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const hasFilters = Boolean(
    search ||
      locationFilter ||
      typeFilter ||
      (isStaff && statusFilter !== "all")
  );

  const resetFilters = () => {
    setSearch("");
    setLocationFilter("");
    setTypeFilter("");
    setStatusFilter(isStaff ? "all" : "open");
  };

  return (
    <AppShell>
      <PageHeader
        kicker={isStaff ? "Job Management" : "Opportunities"}
        title={isStaff ? "Open & Managed Positions" : "Find Your Next Role"}
        description={
          isStaff
            ? "Create, edit, pause or close requisitions across your hiring workspace."
            : "Browse active openings and apply directly with your HireFlow profile."
        }
        action={
          isStaff && (
            <Button onClick={() => navigate("/job/new")}>
              <Plus className="h-4 w-4" />
              Post New Job
            </Button>
          )
        }
      />

      <div className="space-y-5">
        <FilterBar
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search by job title, description, or skill..."
          hasActiveFilters={hasFilters}
          onReset={resetFilters}
        >
          <input
            type="text"
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            placeholder="Location..."
            className="h-10 w-full rounded-control border border-line bg-white px-3 text-sm text-ink placeholder:text-ink-subtle focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15 sm:w-40"
          />
          <FilterSelect value={typeFilter} onChange={setTypeFilter}>
            <option value="">All types</option>
            {JOB_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </FilterSelect>
          {isStaff && (
            <FilterSelect value={statusFilter} onChange={setStatusFilter}>
              <option value="all">All statuses</option>
              {JOB_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st.charAt(0).toUpperCase() + st.slice(1)}
                </option>
              ))}
            </FilterSelect>
          )}
        </FilterBar>

        <div className="flex items-center justify-between text-xs text-ink-muted">
          <span>
            <strong className="font-semibold text-ink tabular-nums">
              {jobs.length}
            </strong>{" "}
            {jobs.length === 1 ? "position" : "positions"} found
          </span>
          {totalPages > 1 && (
            <span className="tabular-nums">
              Page {page} of {totalPages}
            </span>
          )}
        </div>

        {error ? (
          <ErrorState description={error} onRetry={loadJobs} />
        ) : loading ? (
          <CardGridSkeleton count={4} />
        ) : pagedJobs.length === 0 ? (
          <EmptyState
            icon={BriefcaseBusiness}
            title="No positions match your filters"
            description={
              hasFilters
                ? "Try clearing or adjusting your search criteria."
                : "No job openings have been published yet."
            }
            action={
              hasFilters ? (
                <Button variant="secondary" onClick={resetFilters}>
                  Reset filters
                </Button>
              ) : isStaff ? (
                <Button onClick={() => navigate("/job/new")}>
                  <Plus className="h-4 w-4" />
                  Create first job
                </Button>
              ) : null
            }
          />
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {pagedJobs.map((job) => (
                <Card
                  key={job._id}
                  className="flex flex-col justify-between transition-all duration-150 hover:border-brand/40 hover:shadow-elevated"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-control bg-brand-soft text-brand">
                          <Building2 className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <Link
                            to={`/jobs/${job._id}`}
                            className="block truncate font-heading text-base font-bold text-navy hover:text-brand"
                          >
                            {job.title}
                          </Link>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2.5 text-xs text-ink-muted">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5" />
                              {job.location || "Remote"}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Clock3 className="h-3.5 w-3.5" />
                              {job.type || "Full-time"}
                            </span>
                          </div>
                        </div>
                      </div>
                      <StatusBadge status={job.status || "open"} />
                    </div>

                    <p className="mt-3.5 line-clamp-3 text-sm leading-relaxed text-ink-muted">
                      {job.description}
                    </p>

                    {Array.isArray(job.skills) && job.skills.length > 0 && (
                      <div className="mt-4 flex flex-wrap gap-1.5">
                        {job.skills.slice(0, 5).map((skill) => (
                          <SkillTag key={skill}>{skill}</SkillTag>
                        ))}
                        {job.skills.length > 5 && (
                          <span className="px-1.5 py-0.5 text-xs text-ink-muted">
                            +{job.skills.length - 5} more
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line-subtle pt-4">
                    <div>
                      <p className="text-sm font-bold text-ink">
                        {job.salary || "Competitive compensation"}
                      </p>
                      <p className="text-xs text-ink-muted">
                        {job.experience || "Flexible experience"}
                        {typeof job.applicantCount === "number" && isStaff
                          ? ` · ${job.applicantCount} applicant${
                              job.applicantCount === 1 ? "" : "s"
                            }`
                          : job.deadline
                          ? ` · Closes ${formatDate(job.deadline)}`
                          : ""}
                      </p>
                    </div>

                    {isStaff ? (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <select
                          aria-label={`Change status for ${job.title}`}
                          value={job.status || "open"}
                          onChange={(e) =>
                            handleStatusChange(job._id, e.target.value)
                          }
                          className="h-8 rounded-lg border border-line bg-white px-2 text-xs font-medium text-ink focus:border-brand focus:outline-none"
                        >
                          <option value="open">Open</option>
                          <option value="draft">Draft</option>
                          <option value="paused">Paused</option>
                          <option value="closed">Closed</option>
                        </select>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => navigate(`/jobs/${job._id}`)}
                          title="View details"
                        >
                          <Users className="h-3.5 w-3.5" />
                          Details
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => navigate(`/job/edit/${job._id}`)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => setDeleteTarget(job)}
                          aria-label={`Delete ${job.title}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    ) : (
                      <Button
                        size="sm"
                        onClick={() => navigate(`/jobs/${job._id}`)}
                      >
                        View Role
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </Card>
              ))}
            </div>

            <Pagination
              page={page}
              totalPages={totalPages}
              totalItems={jobs.length}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
            />
          </>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        loading={deleting}
        title="Delete job position?"
        description={`Are you sure you want to delete "${deleteTarget?.title}"? Existing applications referencing this role will lose their job metadata.`}
        confirmLabel="Delete position"
      />
    </AppShell>
  );
}
