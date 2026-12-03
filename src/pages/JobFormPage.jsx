import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowUpRight,
  Building2,
  Clock3,
  MapPin,
  RefreshCw,
  Save,
  Sparkles,
} from "lucide-react";
import { AppShell, PageHeader } from "../components/layout/AppShell";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { StatusBadge } from "../components/ui/Badge";
import { Skeleton } from "../components/ui/DataDisplay";
import {
  InputField,
  SelectField,
  TextareaField,
} from "../components/ui/FormFields";
import { useToast } from "../context/ToastContext";
import { api, getErrorMessage, JOB_STATUSES, JOB_TYPES } from "../lib/api";

export function JobFormPage({ edit = false }) {
  const navigate = useNavigate();
  const { id } = useParams();
  const toast = useToast();

  const [loading, setLoading] = useState(edit);
  const [saving, setSaving] = useState(false);
  const [generatingJD, setGeneratingJD] = useState(false);
  const [generatedPreview, setGeneratedPreview] = useState(null);
  const [errors, setErrors] = useState({});

  const [form, setForm] = useState({
    title: "",
    department: "Engineering",
    description: "",
    skills: "",
    experience: "",
    salary: "",
    location: "",
    type: "Full-time",
    deadline: "",
    status: "open",
  });

  useEffect(() => {
    if (!edit || !id) return;
    setLoading(true);
    api
      .get(`/jobs/${id}`)
      .then(({ data }) => {
        setForm({
          title: data.title || "",
          department: data.department || "Engineering",
          description: data.description || "",
          skills: Array.isArray(data.skills) ? data.skills.join(", ") : "",
          experience: data.experience || "",
          salary: data.salary || "",
          location: data.location || "",
          type: data.type || "Full-time",
          deadline: data.deadline || "",
          status: data.status || "open",
        });
      })
      .catch((err) => {
        toast.error("Failed to load job", getErrorMessage(err));
        navigate("/jobs");
      })
      .finally(() => setLoading(false));
  }, [edit, id, navigate, toast]);

  const setField = (key, val) => {
    setForm((prev) => ({ ...prev, [key]: val }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: "" }));
  };

  const validate = () => {
    const next = {};
    if (!form.title.trim()) next.title = "Job title is required.";
    if (!form.description.trim() || form.description.trim().length < 20) {
      next.description =
        "Please provide a detailed description (at least 20 characters).";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleGenerateJD = async () => {
    if (!form.title.trim()) {
      setErrors((prev) => ({
        ...prev,
        title: "Enter a job title first to generate a description.",
      }));
      return;
    }
    setGeneratingJD(true);
    try {
      const { data } = await api.post("/ai/generate-jd", {
        title: form.title.trim(),
        department: form.department || "Engineering",
        experienceLevel: form.experience || "Mid-Level (2–5 years)",
        skills: form.skills,
        type: form.type,
        location: form.location || "Remote",
      });
      setGeneratedPreview(data);
      setField("description", data.formattedDescription);
      toast.success(
        "Job description generated",
        "Review and edit the description below before saving or publishing."
      );
    } catch (err) {
      toast.error("JD generation failed", getErrorMessage(err));
    } finally {
      setGeneratingJD(false);
    }
  };

  const submitWithStatus = async (overrideStatus) => {
    if (!validate()) return;

    const payload = {
      ...form,
      status: overrideStatus || form.status,
    };

    setSaving(true);
    try {
      if (edit) {
        await api.put(`/jobs/${id}`, payload);
        toast.success("Job updated", `"${payload.title}" saved.`);
      } else {
        await api.post("/jobs", payload);
        toast.success(
          payload.status === "draft" ? "Draft saved" : "Job published",
          payload.status === "draft"
            ? `"${payload.title}" saved as draft.`
            : `"${payload.title}" is now live.`
        );
      }
      navigate("/jobs");
    } catch (err) {
      toast.error("Save failed", getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    submitWithStatus();
  };

  const previewSkills = form.skills
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 6);

  return (
    <AppShell>
      <div className="mb-4">
        <Link
          to="/jobs"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted hover:text-brand"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to jobs
        </Link>
      </div>

      <PageHeader
        kicker="Job Management & AI Writer"
        title={edit ? "Edit Job Position" : "Create New Job"}
        description={
          edit
            ? "Keep role details, compensation, and status up to date."
            : "Configure role metadata or generate a structured job description with AI, then save as draft or publish."
        }
      />

      {loading ? (
        <Skeleton className="h-96 rounded-card" />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-8" padding="p-6">
            <form onSubmit={handleSubmit} noValidate className="space-y-6">
              <div className="space-y-4 border-b border-line-subtle pb-6">
                <div className="flex items-center gap-3">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-soft text-xs font-bold text-brand">
                    01
                  </span>
                  <div>
                    <h2 className="font-heading text-base font-bold text-ink">
                      Role Basics
                    </h2>
                    <p className="text-xs text-ink-muted">
                      Title, department, location, employment type, and status.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <InputField
                    label="Job title"
                    required
                    placeholder="Senior Frontend Engineer"
                    value={form.title}
                    error={errors.title}
                    onChange={(e) => setField("title", e.target.value)}
                  />
                  <InputField
                    label="Department"
                    placeholder="Engineering, Product, Design..."
                    value={form.department}
                    onChange={(e) => setField("department", e.target.value)}
                  />
                  <InputField
                    label="Location"
                    placeholder="Bangalore, India · Hybrid"
                    value={form.location}
                    onChange={(e) => setField("location", e.target.value)}
                  />
                  <InputField
                    label="Experience level"
                    placeholder="3–5 years"
                    value={form.experience}
                    onChange={(e) => setField("experience", e.target.value)}
                  />
                  <InputField
                    label="Compensation / Salary"
                    placeholder="₹18–26 LPA"
                    value={form.salary}
                    onChange={(e) => setField("salary", e.target.value)}
                  />
                  <SelectField
                    label="Employment type"
                    value={form.type}
                    onChange={(e) => setField("type", e.target.value)}
                  >
                    {JOB_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </SelectField>
                  <InputField
                    label="Deadline"
                    type="date"
                    value={form.deadline}
                    onChange={(e) => setField("deadline", e.target.value)}
                  />
                  <SelectField
                    label="Status"
                    value={form.status}
                    onChange={(e) => setField("status", e.target.value)}
                  >
                    {JOB_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st.charAt(0).toUpperCase() + st.slice(1)}
                      </option>
                    ))}
                  </SelectField>
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-soft text-xs font-bold text-brand">
                      02
                    </span>
                    <div>
                      <h2 className="font-heading text-base font-bold text-ink">
                        Skills & AI Job Description
                      </h2>
                      <p className="text-xs text-ink-muted">
                        Generate summary, responsibilities, qualifications, and
                        benefits.
                      </p>
                    </div>
                  </div>

                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    loading={generatingJD}
                    onClick={handleGenerateJD}
                  >
                    {generatedPreview ? (
                      <RefreshCw className="h-3.5 w-3.5" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5 text-brand" />
                    )}
                    {generatedPreview
                      ? "Regenerate with AI"
                      : "Generate JD with AI"}
                  </Button>
                </div>

                <InputField
                  label="Required skills"
                  hint="Comma separated"
                  placeholder="React, TypeScript, Node.js, MongoDB, Tailwind CSS"
                  value={form.skills}
                  onChange={(e) => setField("skills", e.target.value)}
                />

                <TextareaField
                  label="Job description"
                  required
                  rows={12}
                  placeholder="Outline summary, responsibilities, required qualifications, preferred skills, and benefits..."
                  value={form.description}
                  error={errors.description}
                  onChange={(e) => setField("description", e.target.value)}
                />
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-line-subtle pt-5">
                <Button
                  variant="secondary"
                  onClick={() => navigate("/jobs")}
                  disabled={saving}
                >
                  Cancel
                </Button>
                {!edit && (
                  <Button
                    type="button"
                    variant="secondary"
                    loading={saving}
                    onClick={() => submitWithStatus("draft")}
                  >
                    <Save className="h-4 w-4" />
                    Save Draft
                  </Button>
                )}
                <Button
                  type="button"
                  loading={saving}
                  onClick={() =>
                    submitWithStatus(edit ? form.status : "open")
                  }
                >
                  {edit ? "Save changes" : "Publish position"}
                  <ArrowUpRight className="h-4 w-4" />
                </Button>
              </div>
            </form>
          </Card>

          <aside className="lg:col-span-4">
            <div className="sticky top-24 rounded-panel bg-navy p-6 text-white shadow-elevated">
              <p className="text-[10px] font-bold uppercase tracking-widest text-brand-lavender">
                Live Candidate Preview
              </p>

              <div className="mt-5 flex items-start justify-between gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-control bg-white/10 text-brand-lavender">
                  <Building2 className="h-6 w-6" />
                </div>
                <StatusBadge status={form.status} />
              </div>

              <h3 className="mt-4 font-heading text-xl font-bold leading-snug text-white">
                {form.title || "Position Title"}
              </h3>
              <p className="mt-0.5 text-xs text-brand-lavender">
                {form.department || "Department"}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-300">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" />
                  {form.location || "Remote"}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock3 className="h-3.5 w-3.5" />
                  {form.type}
                </span>
              </div>

              <div className="my-5 border-y border-white/15 py-3.5">
                <p className="text-base font-bold text-white">
                  {form.salary || "Salary not disclosed"}
                </p>
                <p className="mt-0.5 text-xs text-slate-300">
                  {form.experience || "Experience flexible"}
                </p>
              </div>

              <div>
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Key Skills
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {previewSkills.length > 0 ? (
                    previewSkills.map((s) => (
                      <span
                        key={s}
                        className="rounded-md bg-white/10 px-2.5 py-1 text-xs font-medium text-slate-200"
                      >
                        {s}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-slate-400">
                      Skills will appear here
                    </span>
                  )}
                </div>
              </div>
            </div>
          </aside>
        </div>
      )}
    </AppShell>
  );
}
