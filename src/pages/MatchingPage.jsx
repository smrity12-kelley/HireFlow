import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  CheckCircle2,
  Info,
  SlidersHorizontal,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { AppShell, PageHeader } from "../components/layout/AppShell";
import { Button } from "../components/ui/Button";
import { Card, CardHeader } from "../components/ui/Card";
import { SkillTag, StatusBadge } from "../components/ui/Badge";
import {
  EmptyState,
  ErrorState,
  FilterSelect,
  Skeleton,
} from "../components/ui/DataDisplay";
import { useToast } from "../context/ToastContext";
import { api, getErrorMessage, getInitials } from "../lib/api";

export function MatchingPage() {
  const toast = useToast();

  const [jobs, setJobs] = useState([]);
  const [selectedJobId, setSelectedJobId] = useState("");
  const [minScore, setMinScore] = useState("0");
  const [onlyApplicants, setOnlyApplicants] = useState(false);

  const [result, setResult] = useState(null);
  const [loadingJobs, setLoadingJobs] = useState(true);
  const [loadingMatches, setLoadingMatches] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoadingJobs(true);
    api
      .get("/jobs", { params: { status: "all" } })
      .then(({ data }) => {
        const list = Array.isArray(data) ? data : [];
        setJobs(list);
        if (list.length > 0) {
          setSelectedJobId(list[0]._id);
        }
      })
      .catch((err) => setError(getErrorMessage(err, "Unable to load jobs.")))
      .finally(() => setLoadingJobs(false));
  }, []);

  const runMatch = useCallback(async () => {
    if (!selectedJobId) return;
    setLoadingMatches(true);
    setError("");
    try {
      const { data } = await api.get(`/ai/match/job/${selectedJobId}`, {
        params: {
          minScore,
          onlyApplicants: onlyApplicants ? "true" : "false",
        },
      });
      setResult(data);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to compute candidate matches."));
    } finally {
      setLoadingMatches(false);
    }
  }, [selectedJobId, minScore, onlyApplicants]);

  useEffect(() => {
    if (selectedJobId) runMatch();
  }, [selectedJobId, minScore, onlyApplicants, runMatch]);

  const handleQuickShortlist = async (appId, candName) => {
    try {
      await api.put(`/applications/${appId}/status`, { status: "Shortlisted" });
      toast.success("Candidate shortlisted", `${candName} moved to Shortlisted.`);
      runMatch();
    } catch (err) {
      toast.error("Update failed", getErrorMessage(err));
    }
  };

  const scoreTone = (score) => {
    if (score >= 75) return "text-status-success bg-status-successBg border-status-successBorder";
    if (score >= 50) return "text-brand bg-brand-soft border-indigo-200";
    return "text-status-warning bg-status-warningBg border-status-warningBorder";
  };

  return (
    <AppShell>
      <PageHeader
        kicker="AI Intelligence"
        title="Candidate-Job Matching"
        description="Rank candidates transparently by skills, experience, education, and relevant projects—supporting human decisions without automated rejection."
      />

      <div className="space-y-5">
        {/* Controls Bar */}
        <Card padding="p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-1 flex-wrap items-center gap-3">
              <div className="min-w-[240px] flex-1">
                <FilterSelect
                  value={selectedJobId}
                  onChange={setSelectedJobId}
                  className="w-full"
                >
                  {jobs.length === 0 ? (
                    <option value="">No jobs available</option>
                  ) : (
                    jobs.map((j) => (
                      <option key={j._id} value={j._id}>
                        {j.title} ({j.status})
                      </option>
                    ))
                  )}
                </FilterSelect>
              </div>

              <FilterSelect value={minScore} onChange={setMinScore}>
                <option value="0">All match scores</option>
                <option value="40">40%+ match</option>
                <option value="60">60%+ match</option>
                <option value="75">75%+ strong match</option>
              </FilterSelect>

              <label className="inline-flex cursor-pointer items-center gap-2 rounded-control border border-line bg-canvas px-3 py-2 text-xs font-semibold text-ink">
                <input
                  type="checkbox"
                  checked={onlyApplicants}
                  onChange={(e) => setOnlyApplicants(e.target.checked)}
                  className="rounded border-line text-brand focus:ring-brand"
                />
                Job applicants only
              </label>
            </div>

            <Button variant="secondary" onClick={runMatch} loading={loadingMatches}>
              <SlidersHorizontal className="h-4 w-4" />
              Recalculate Ranking
            </Button>
          </div>
        </Card>

        {/* Transparency Banner */}
        <div className="flex items-start gap-2.5 rounded-card border border-line bg-surface px-4 py-3 text-xs text-ink-muted">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
          <span>
            <strong className="text-ink">Transparent scoring criteria:</strong>{" "}
            Skills overlap (55%), Experience level (25%), Education alignment
            (10%), and Relevant projects/domain context (10%). Personal
            attributes are never used, and candidates are never auto-rejected.
          </span>
        </div>

        {error ? (
          <ErrorState description={error} onRetry={runMatch} />
        ) : loadingJobs || loadingMatches ? (
          <div className="space-y-4">
            <Skeleton className="h-36 rounded-card" />
            <Skeleton className="h-36 rounded-card" />
          </div>
        ) : !selectedJobId ? (
          <EmptyState
            icon={Sparkles}
            title="Create a job position first"
            description="Publish or save a job posting to rank matching candidates."
          />
        ) : !result?.matches?.length ? (
          <EmptyState
            icon={UserCheck}
            title="No candidates match the selected score filter"
            description="Lower the minimum match score or uncheck 'Job applicants only' to evaluate the full talent pool."
          />
        ) : (
          <div className="space-y-4">
            <p className="text-xs text-ink-muted">
              Showing{" "}
              <strong className="font-semibold text-ink tabular-nums">
                {result.matches.length}
              </strong>{" "}
              ranked candidates out of {result.totalEvaluated} evaluated for{" "}
              <strong className="text-navy">{result.job?.title}</strong>
            </p>

            {result.matches.map((m, idx) => (
              <Card key={m.candidate._id} padding="p-5">
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                  <div className="flex items-start gap-3.5">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-control bg-brand-soft text-sm font-bold text-brand">
                      {getInitials(m.candidate.name)}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-ink-subtle tabular-nums">
                          #{idx + 1}
                        </span>
                        <Link
                          to={`/candidates/${m.candidate._id}`}
                          className="font-heading text-base font-bold text-navy hover:text-brand"
                        >
                          {m.candidate.name}
                        </Link>
                        {m.applicationStatus && (
                          <StatusBadge status={m.applicationStatus} />
                        )}
                      </div>
                      <p className="text-xs text-ink-muted">
                        {m.candidate.email}
                        {m.relevantExperience
                          ? ` · ${m.relevantExperience}`
                          : ""}
                      </p>
                      <p className="mt-2 text-xs text-ink">{m.explanation}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div
                      className={`rounded-card border px-3.5 py-2 text-center ${scoreTone(
                        m.score
                      )}`}
                    >
                      <p className="text-[10px] font-bold uppercase tracking-wider">
                        Match Score
                      </p>
                      <p className="font-sans text-xl font-extrabold tabular-nums">
                        {m.score}%
                      </p>
                    </div>
                  </div>
                </div>

                {/* Breakdown & Skill Gap */}
                <div className="mt-4 grid grid-cols-1 gap-4 border-t border-line-subtle pt-4 md:grid-cols-3">
                  <div>
                    <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                      Score Breakdown
                    </p>
                    <div className="grid grid-cols-2 gap-1.5 text-xs tabular-nums">
                      <span>Skills: {m.breakdown.skillsScore}%</span>
                      <span>Experience: {m.breakdown.experienceScore}%</span>
                      <span>Education: {m.breakdown.educationScore}%</span>
                      <span>Projects: {m.breakdown.projectScore}%</span>
                    </div>
                  </div>

                  <div>
                    <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-status-success">
                      Matched Skills ({m.matchedSkills.length})
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {m.matchedSkills.length ? (
                        m.matchedSkills.map((sk) => (
                          <SkillTag key={sk}>{sk}</SkillTag>
                        ))
                      ) : (
                        <span className="text-xs text-ink-subtle">None</span>
                      )}
                    </div>
                  </div>

                  <div>
                    <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-status-warning">
                      Missing / Unlisted Skills ({m.missingSkills.length})
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {m.missingSkills.length ? (
                        m.missingSkills.map((sk) => (
                          <span
                            key={sk}
                            className="rounded-md border border-status-warningBorder bg-status-warningBg px-2 py-0.5 text-xs font-medium text-status-warning"
                          >
                            {sk}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-status-success">
                          All required skills matched
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-line-subtle pt-3">
                  {m.applicationId &&
                    m.applicationStatus !== "Shortlisted" &&
                    m.applicationStatus !== "Hired" && (
                      <Button
                        variant="success"
                        size="sm"
                        onClick={() =>
                          handleQuickShortlist(
                            m.applicationId,
                            m.candidate.name
                          )
                        }
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Shortlist Applicant
                      </Button>
                    )}
                  <Link to={`/candidates/${m.candidate._id}`}>
                    <Button variant="secondary" size="sm">
                      Review Profile
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
