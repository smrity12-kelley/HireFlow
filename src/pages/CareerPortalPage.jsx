import React, { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowUpRight,
  BriefcaseBusiness,
  Building2,
  CheckCircle2,
  Clock3,
  MapPin,
  Search,
  Send,
  Upload,
} from "lucide-react";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { SkillTag, StatusBadge } from "../components/ui/Badge";
import { Modal } from "../components/ui/Modal";
import {
  CardGridSkeleton,
  EmptyState,
  FilterBar,
  FilterSelect,
} from "../components/ui/DataDisplay";
import { InputField, TextareaField } from "../components/ui/FormFields";
import { useToast } from "../context/ToastContext";
import {
  api,
  formatDate,
  getErrorMessage,
  JOB_TYPES,
} from "../lib/api";

function PublicNavbar({ onOpenTrack }) {
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-surface/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link to="/careers" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-control bg-navy font-heading text-base font-extrabold text-white">
            H
          </div>
          <span className="font-heading text-xl font-extrabold tracking-tight text-navy">
            Hire<span className="text-brand">Flow</span>{" "}
            <span className="text-xs font-semibold text-ink-muted">Careers</span>
          </span>
        </Link>
        <div className="flex items-center gap-2.5">
          <Button variant="secondary" size="sm" onClick={onOpenTrack}>
            <Search className="h-3.5 w-3.5" />
            Track Application
          </Button>
          <Link to="/login">
            <Button size="sm">Sign In</Button>
          </Link>
        </div>
      </div>
    </header>
  );
}

export function CareerPortalPage() {
  const { id } = useParams();
  const toast = useToast();

  const [jobs, setJobs] = useState([]);
  const [selectedJob, setSelectedJob] = useState(null);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [location, setLocation] = useState("");
  const [type, setType] = useState("");
  const [department, setDepartment] = useState("");

  // Public apply form
  const [applyForm, setApplyForm] = useState({
    name: "",
    email: "",
    phone: "",
    coverLetter: "",
    resume: null,
  });
  const [submitting, setSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState(null);

  // Public status tracker modal
  const [trackOpen, setTrackOpen] = useState(false);
  const [trackEmail, setTrackEmail] = useState("");
  const [tracking, setTracking] = useState(false);
  const [trackedApps, setTrackedApps] = useState(null);

  useEffect(() => {
    document.title = selectedJob
      ? `${selectedJob.title} — HireFlow Careers`
      : "Careers — Open Roles at HireFlow";
    return () => {
      document.title = "HireFlow — Recruitment Management Platform";
    };
  }, [selectedJob]);

  const loadJobs = useCallback(async () => {
    setLoading(true);
    try {
      if (id) {
        const { data } = await api.get(`/careers/jobs/${id}`);
        setSelectedJob(data);
      } else {
        setSelectedJob(null);
        const { data } = await api.get("/careers/jobs", {
          params: { search, location, type, department },
        });
        setJobs(Array.isArray(data) ? data : []);
      }
    } catch {
      setSelectedJob(null);
      setJobs([]);
    } finally {
      setLoading(false);
    }
  }, [id, search, location, type, department]);

  useEffect(() => {
    const t = setTimeout(loadJobs, 150);
    return () => clearTimeout(t);
  }, [loadJobs]);

  const handlePublicApply = async (e) => {
    e.preventDefault();
    if (!applyForm.name.trim() || !applyForm.email.trim()) {
      toast.warning("Missing fields", "Full name and email are required.");
      return;
    }
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("jobId", id);
      fd.append("name", applyForm.name.trim());
      fd.append("email", applyForm.email.trim());
      fd.append("phone", applyForm.phone.trim());
      fd.append("coverLetter", applyForm.coverLetter.trim());
      if (applyForm.resume) {
        fd.append("resume", applyForm.resume);
      }
      const { data } = await api.post("/careers/apply", fd);
      setConfirmation(data);
      toast.success("Application submitted", "Thank you for applying!");
    } catch (err) {
      toast.error("Submission failed", getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleTrack = async (e) => {
    e.preventDefault();
    if (!trackEmail.trim()) return;
    setTracking(true);
    try {
      const { data } = await api.get("/careers/track", {
        params: { email: trackEmail.trim() },
      });
      setTrackedApps(Array.isArray(data) ? data : []);
    } catch (err) {
      toast.error("Lookup failed", getErrorMessage(err));
    } finally {
      setTracking(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <PublicNavbar onOpenTrack={() => setTrackOpen(true)} />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-10">
        {id ? (
          <div>
            <Link
              to="/careers"
              className="mb-5 inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted hover:text-brand"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              All open positions
            </Link>

            {loading ? (
              <CardGridSkeleton count={2} />
            ) : !selectedJob ? (
              <EmptyState
                icon={BriefcaseBusiness}
                title="Position unavailable"
                description="This role may have been filled or closed."
                action={
                  <Link to="/careers">
                    <Button>View Open Roles</Button>
                  </Link>
                }
              />
            ) : (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="space-y-6 lg:col-span-7">
                  <Card padding="p-6">
                    <div className="flex items-start gap-4">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-control bg-brand-soft text-brand">
                        <Building2 className="h-6 w-6" />
                      </div>
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-brand">
                          {selectedJob.department || "Open Opportunity"}
                        </p>
                        <h1 className="mt-1 font-heading text-2xl font-bold text-navy sm:text-3xl">
                          {selectedJob.title}
                        </h1>
                        <div className="mt-2 flex flex-wrap gap-3 text-xs text-ink-muted">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5" />
                            {selectedJob.location || "Remote"}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock3 className="h-3.5 w-3.5" />
                            {selectedJob.type}
                          </span>
                          {selectedJob.salary && (
                            <span className="font-semibold text-navy">
                              {selectedJob.salary}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="mt-6 whitespace-pre-wrap border-t border-line-subtle pt-5 text-sm leading-7 text-ink-muted">
                      {selectedJob.description}
                    </div>

                    {selectedJob.skills?.length > 0 && (
                      <div className="mt-6 border-t border-line-subtle pt-5">
                        <p className="mb-2.5 text-xs font-bold uppercase tracking-wider text-ink-muted">
                          Key Skills
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {selectedJob.skills.map((s) => (
                            <SkillTag key={s}>{s}</SkillTag>
                          ))}
                        </div>
                      </div>
                    )}
                  </Card>
                </div>

                <div className="lg:col-span-5">
                  <Card className="sticky top-24" padding="p-6">
                    {confirmation ? (
                      <div className="space-y-4 text-center py-4">
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-status-successBg text-status-success">
                          <CheckCircle2 className="h-6 w-6" />
                        </div>
                        <h2 className="font-heading text-xl font-bold text-navy">
                          Application Received
                        </h2>
                        <p className="text-sm text-ink-muted">
                          Your application for{" "}
                          <strong className="text-ink">
                            {confirmation.jobTitle}
                          </strong>{" "}
                          has been submitted.
                        </p>
                        <div className="rounded-control border border-line bg-canvas p-3 text-xs">
                          <p className="text-ink-muted">Tracking Reference</p>
                          <p className="mt-0.5 font-mono font-semibold text-navy">
                            {confirmation.trackingId}
                          </p>
                        </div>
                        <div className="flex flex-col gap-2 pt-2">
                          <Button
                            variant="secondary"
                            onClick={() => {
                              setTrackEmail(applyForm.email);
                              setTrackOpen(true);
                            }}
                          >
                            Track Application Status
                          </Button>
                          <Link to="/register">
                            <Button className="w-full">
                              Create Candidate Account
                            </Button>
                          </Link>
                        </div>
                      </div>
                    ) : (
                      <form onSubmit={handlePublicApply} className="space-y-4">
                        <div>
                          <h2 className="font-heading text-lg font-bold text-navy">
                            Apply for this position
                          </h2>
                          <p className="mt-0.5 text-xs text-ink-muted">
                            Submit your profile and resume directly—no account
                            required beforehand.
                          </p>
                        </div>

                        <InputField
                          label="Full name"
                          required
                          placeholder="Priya Sharma"
                          value={applyForm.name}
                          onChange={(e) =>
                            setApplyForm({ ...applyForm, name: e.target.value })
                          }
                        />
                        <InputField
                          label="Email address"
                          type="email"
                          required
                          placeholder="priya@example.com"
                          value={applyForm.email}
                          onChange={(e) =>
                            setApplyForm({
                              ...applyForm,
                              email: e.target.value,
                            })
                          }
                        />
                        <InputField
                          label="Phone number"
                          placeholder="+91 98765 43210"
                          value={applyForm.phone}
                          onChange={(e) =>
                            setApplyForm({
                              ...applyForm,
                              phone: e.target.value,
                            })
                          }
                        />

                        <div>
                          <span className="block text-xs font-semibold text-ink mb-1.5">
                            Resume (PDF, DOC, DOCX · Max 5 MB)
                          </span>
                          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-control border border-dashed border-line bg-canvas/70 px-4 py-3 text-xs font-semibold text-brand hover:border-brand">
                            <Upload className="h-4 w-4" />
                            {applyForm.resume
                              ? applyForm.resume.name
                              : "Choose resume file"}
                            <input
                              type="file"
                              accept=".pdf,.doc,.docx"
                              className="hidden"
                              onChange={(e) =>
                                setApplyForm({
                                  ...applyForm,
                                  resume: e.target.files?.[0] || null,
                                })
                              }
                            />
                          </label>
                        </div>

                        <TextareaField
                          label="Cover letter"
                          hint="Optional"
                          rows={4}
                          value={applyForm.coverLetter}
                          onChange={(e) =>
                            setApplyForm({
                              ...applyForm,
                              coverLetter: e.target.value,
                            })
                          }
                          placeholder="Share a brief note on your relevant experience..."
                        />

                        <Button
                          type="submit"
                          loading={submitting}
                          className="w-full"
                        >
                          <Send className="h-4 w-4" />
                          Submit Application
                        </Button>
                      </form>
                    )}
                  </Card>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            <section className="rounded-panel bg-navy p-7 text-white shadow-elevated sm:p-10">
              <p className="text-xs font-bold uppercase tracking-widest text-brand-lavender">
                Public Career Portal
              </p>
              <h1 className="mt-2 font-heading text-3xl font-extrabold tracking-tight sm:text-4xl">
                Join teams building high-impact products.
              </h1>
              <p className="mt-2 max-w-2xl text-sm text-slate-300">
                Explore open positions, submit your resume in seconds, and track
                your application status anytime.
              </p>
            </section>

            <FilterBar
              searchValue={search}
              onSearchChange={setSearch}
              searchPlaceholder="Search open roles by title, department, or skill..."
              hasActiveFilters={Boolean(
                search || location || type || department
              )}
              onReset={() => {
                setSearch("");
                setLocation("");
                setType("");
                setDepartment("");
              }}
            >
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="Category / Dept..."
                className="h-10 w-full rounded-control border border-line bg-white px-3 text-sm sm:w-40"
              />
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Location..."
                className="h-10 w-full rounded-control border border-line bg-white px-3 text-sm sm:w-36"
              />
              <FilterSelect value={type} onChange={setType}>
                <option value="">All types</option>
                {JOB_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </FilterSelect>
            </FilterBar>

            {loading ? (
              <CardGridSkeleton count={4} />
            ) : jobs.length === 0 ? (
              <EmptyState
                icon={BriefcaseBusiness}
                title="No open roles match your search"
                description="Try clearing your filters or check back soon for new openings."
              />
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {jobs.map((j) => (
                  <Card
                    key={j._id}
                    className="flex flex-col justify-between hover:border-brand/40 hover:shadow-elevated transition-all"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-[11px] font-bold uppercase tracking-wider text-brand">
                            {j.department || "Open Role"}
                          </p>
                          <Link
                            to={`/careers/${j._id}`}
                            className="mt-1 block font-heading text-lg font-bold text-navy hover:text-brand"
                          >
                            {j.title}
                          </Link>
                        </div>
                        <StatusBadge status="open" />
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-3 text-xs text-ink-muted">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5" />
                          {j.location || "Remote"}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock3 className="h-3.5 w-3.5" />
                          {j.type}
                        </span>
                      </div>
                      <p className="mt-3 line-clamp-3 text-sm text-ink-muted">
                        {j.description}
                      </p>
                      {j.skills?.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {j.skills.slice(0, 5).map((s) => (
                            <SkillTag key={s}>{s}</SkillTag>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="mt-5 flex items-center justify-between border-t border-line-subtle pt-4">
                      <div>
                        <p className="text-sm font-bold text-ink">
                          {j.salary || "Competitive"}
                        </p>
                        <p className="text-xs text-ink-muted">
                          {j.experience || "Flexible experience"}
                        </p>
                      </div>
                      <Link to={`/careers/${j._id}`}>
                        <Button size="sm">
                          Apply Now
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Button>
                      </Link>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Track Application Modal */}
      <Modal
        open={trackOpen}
        onClose={() => setTrackOpen(false)}
        title="Track Your Applications"
        subtitle="Enter the email address used when applying to view current status."
      >
        <form onSubmit={handleTrack} className="flex gap-2">
          <input
            type="email"
            required
            value={trackEmail}
            onChange={(e) => setTrackEmail(e.target.value)}
            placeholder="you@example.com"
            className="h-10 flex-1 rounded-control border border-line px-3 text-sm"
          />
          <Button type="submit" loading={tracking}>
            Check Status
          </Button>
        </form>

        {trackedApps !== null && (
          <div className="mt-4 space-y-2.5">
            {trackedApps.length === 0 ? (
              <p className="py-4 text-center text-xs text-ink-muted">
                No applications found for {trackEmail}.
              </p>
            ) : (
              trackedApps.map((a) => (
                <div
                  key={a._id}
                  className="flex items-center justify-between rounded-control border border-line bg-canvas/50 p-3"
                >
                  <div>
                    <p className="text-sm font-bold text-navy">{a.jobTitle}</p>
                    <p className="text-xs text-ink-muted">
                      {a.location} · Applied {formatDate(a.appliedAt)}
                    </p>
                  </div>
                  <StatusBadge status={a.status} />
                </div>
              ))
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
