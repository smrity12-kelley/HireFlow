import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ArrowUpRight, Building2, Clock3, MapPin } from "lucide-react";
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
  const [errors, setErrors] = useState({});
  const [form, setForm] = useState({
    title: "",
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
      next.description = "Please provide a detailed description (at least 20 characters).";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setSaving(true);
    try {
      if (edit) {
        await api.put(`/jobs/${id}`, form);
        toast.success("Job updated", `"${form.title}" changes saved.`);
      } else {
        await api.post("/jobs", form);
        toast.success("Job published", `"${form.title}" is now live.`);
      }
      navigate("/jobs");
    } catch (err) {
      toast.error("Save failed", getErrorMessage(err));
    } finally {
      setSaving(false);
    }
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
        kicker="Job Management"
        title={edit ? "Edit Job Position" : "Create New Job"}
        description={
          edit
            ? "Keep role details, compensation, and status up to date."
            : "Publish a clear, structured job posting to attract qualified candidates."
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
                      Core title, location, employment type and status.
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
                    label="Location"
                    placeholder="Bangalore, India · Hybrid"
                    value={form.location}
                    onChange={(e) => setField("location", e.target.value)}
                  />
                  <InputField
                    label="Experience"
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
                  <div className="grid grid-cols-2 gap-3">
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
              </div>

              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-soft text-xs font-bold text-brand">
                    02
                  </span>
                  <div>
                    <h2 className="font-heading text-base font-bold text-ink">
                      Skills & Description
                    </h2>
                    <p className="text-xs text-ink-muted">
                      Specify required competencies and responsibilities.
                    </p>
                  </div>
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
                  rows={9}
                  placeholder="Outline day-to-day responsibilities, required qualifications, team structure, and what success looks like in the first 90 days..."
                  value={form.description}
                  error={errors.description}
                  onChange={(e) => setField("description", e.target.value)}
                />
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 border-t border-line-subtle pt-5">
                <Button
                  variant="secondary"
                  onClick={() => navigate("/jobs")}
                  disabled={saving}
                >
                  Cancel
                </Button>
                <Button type="submit" loading={saving}>
                  {edit ? "Save changes" : "Publish position"}
                  <ArrowUpRight className="h-4 w-4" />
                </Button>
              </div>
            </form>
          </Card>

          {/* Editorial Live Preview */}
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
