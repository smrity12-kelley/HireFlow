import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowUpRight,
  ExternalLink,
  FileText,
  GraduationCap,
  Mail,
  UserCheck,
} from "lucide-react";
import { AppShell, PageHeader } from "../components/layout/AppShell";
import { Button } from "../components/ui/Button";
import { SkillTag, StatusBadge } from "../components/ui/Badge";
import {
  DataTable,
  EmptyState,
  ErrorState,
  FilterBar,
  FilterSelect,
  Pagination,
  TableSkeleton,
} from "../components/ui/DataDisplay";
import {
  api,
  APPLICATION_STATUSES,
  getErrorMessage,
  getInitials,
  openProtectedFile,
} from "../lib/api";

const PAGE_SIZE = 10;

export function CandidatesPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [candidates, setCandidates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [statusFilter, setStatusFilter] = useState("");
  const [skillFilter, setSkillFilter] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const q = searchParams.get("search");
    if (q !== null) setSearch(q);
  }, [searchParams]);

  const loadCandidates = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/candidates", {
        params: {
          search: search.trim(),
          status: statusFilter,
          skill: skillFilter.trim(),
        },
      });
      setCandidates(Array.isArray(data) ? data : []);
      setPage(1);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load candidate directory."));
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, skillFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadCandidates();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadCandidates]);

  const totalPages = Math.max(1, Math.ceil(candidates.length / PAGE_SIZE));
  const paged = useMemo(
    () => candidates.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [candidates, page]
  );

  const hasFilters = Boolean(search || statusFilter || skillFilter);

  const columns = [
    {
      key: "name",
      label: "Candidate",
      render: (c) => (
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-xs font-bold text-brand">
            {getInitials(c.name)}
          </div>
          <div className="min-w-0">
            <p className="font-semibold text-navy">{c.name}</p>
            <p className="flex items-center gap-1 text-xs text-ink-muted">
              <Mail className="h-3 w-3" />
              {c.email}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: "skills",
      label: "Skills",
      render: (c) =>
        Array.isArray(c.skills) && c.skills.length > 0 ? (
          <div className="flex max-w-[240px] flex-wrap gap-1">
            {c.skills.slice(0, 3).map((s) => (
              <SkillTag key={s}>{s}</SkillTag>
            ))}
            {c.skills.length > 3 && (
              <span className="text-xs text-ink-muted">
                +{c.skills.length - 3}
              </span>
            )}
          </div>
        ) : (
          <span className="text-xs text-ink-subtle">Not specified</span>
        ),
    },
    {
      key: "experience",
      label: "Experience & Education",
      render: (c) => (
        <div>
          <p className="text-sm font-medium text-ink">
            {c.experience || "Not specified"}
          </p>
          {c.education && (
            <p className="flex items-center gap-1 text-xs text-ink-muted">
              <GraduationCap className="h-3 w-3" />
              {c.education}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "applicationsCount",
      label: "Activity",
      render: (c) => (
        <div className="tabular-nums">
          <p className="text-sm font-semibold text-ink">
            {c.applicationsCount ?? 0} apps · {c.interviewsCount ?? 0} iv
          </p>
          {c.latestJob && (
            <p className="max-w-[160px] truncate text-xs text-ink-muted">
              Latest: {c.latestJob}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "latestStatus",
      label: "Status",
      render: (c) => <StatusBadge status={c.latestStatus || "No Applications"} />,
    },
    {
      key: "resume",
      label: "Resume",
      render: (c) =>
        c.resume ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openProtectedFile(c.resume).catch(() => {});
            }}
            className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
          >
            <FileText className="h-3.5 w-3.5" />
            Resume
            <ExternalLink className="h-3 w-3" />
          </button>
        ) : (
          <span className="text-xs text-ink-subtle">None</span>
        ),
    },
    {
      key: "actions",
      label: "",
      render: (c) => (
        <Button
          variant="secondary"
          size="sm"
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/candidates/${c._id}`);
          }}
        >
          Profile
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Button>
      ),
    },
  ];

  return (
    <AppShell>
      <PageHeader
        kicker="Talent Pool"
        title="Candidate Directory"
        description="Search registered candidates, inspect skills and resumes, and review application histories."
      />

      <div className="space-y-5">
        <FilterBar
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search candidates by name, email, education, or skill..."
          hasActiveFilters={hasFilters}
          onReset={() => {
            setSearch("");
            setStatusFilter("");
            setSkillFilter("");
          }}
        >
          <input
            type="text"
            value={skillFilter}
            onChange={(e) => setSkillFilter(e.target.value)}
            placeholder="Filter by skill..."
            className="h-10 w-full rounded-control border border-line bg-white px-3 text-sm text-ink placeholder:text-ink-subtle focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15 sm:w-40"
          />
          <FilterSelect value={statusFilter} onChange={setStatusFilter}>
            <option value="">All statuses</option>
            {APPLICATION_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
            <option value="No Applications">No Applications</option>
          </FilterSelect>
        </FilterBar>

        <div className="flex items-center justify-between text-xs text-ink-muted">
          <span>
            <strong className="font-semibold text-ink tabular-nums">
              {candidates.length}
            </strong>{" "}
            {candidates.length === 1 ? "candidate" : "candidates"} in directory
          </span>
        </div>

        {error ? (
          <ErrorState description={error} onRetry={loadCandidates} />
        ) : loading ? (
          <TableSkeleton rows={6} />
        ) : paged.length === 0 ? (
          <EmptyState
            icon={UserCheck}
            title="No candidates found"
            description={
              hasFilters
                ? "Try clearing your filters to see more candidates."
                : "Candidates who register on HireFlow will appear here."
            }
          />
        ) : (
          <>
            <DataTable
              columns={columns}
              data={paged}
              onRowClick={(c) => navigate(`/candidates/${c._id}`)}
            />
            <Pagination
              page={page}
              totalPages={totalPages}
              totalItems={candidates.length}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
            />
          </>
        )}
      </div>
    </AppShell>
  );
}
