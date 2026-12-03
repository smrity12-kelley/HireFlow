import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FileSearch,
  FileText,
  Sparkles,
  Upload,
  UserPlus,
} from "lucide-react";
import { AppShell, PageHeader } from "../components/layout/AppShell";
import { Button } from "../components/ui/Button";
import { Card, CardHeader } from "../components/ui/Card";
import { InputField, TextareaField } from "../components/ui/FormFields";
import { useToast } from "../context/ToastContext";
import {
  api,
  fetchProtectedBlobUrl,
  getErrorMessage,
  openProtectedFile,
} from "../lib/api";

export function ResumeParserPage() {
  const navigate = useNavigate();
  const toast = useToast();

  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [previewTab, setPreviewTab] = useState("text");

  const [parsedResult, setParsedResult] = useState(null);
  const [pdfBlobUrl, setPdfBlobUrl] = useState("");
  const [duplicates, setDuplicates] = useState([]);
  const [updateExistingId, setUpdateExistingId] = useState("");

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    skills: "",
    education: "",
    experience: "",
    companies: "",
    projects: "",
    certifications: "",
  });

  const handleFile = async (file) => {
    if (!file) return;
    const lower = file.name.toLowerCase();
    if (!lower.endsWith(".pdf") && !lower.endsWith(".docx")) {
      toast.error("Invalid file type", "Only PDF and DOCX resumes are supported.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("File too large", "Maximum supported file size is 5 MB.");
      return;
    }

    setParsing(true);
    setParsedResult(null);
    setDuplicates([]);
    setUpdateExistingId("");

    try {
      const fd = new FormData();
      fd.append("resume", file);
      const { data } = await api.post("/ai/parse-resume", fd);
      setParsedResult(data);
      const ex = data.extracted || {};
      setForm({
        name: ex.name || "",
        email: ex.email || "",
        phone: ex.phone || "",
        skills: Array.isArray(ex.skills) ? ex.skills.join(", ") : "",
        education: ex.education || "",
        experience: ex.experience || "",
        companies: Array.isArray(ex.companies) ? ex.companies.join(", ") : "",
        projects: Array.isArray(ex.projects) ? ex.projects.join("\n") : "",
        certifications: Array.isArray(ex.certifications)
          ? ex.certifications.join(", ")
          : "",
      });
      setDuplicates(data.duplicates || []);
      if (data.originalName?.toLowerCase().endsWith(".pdf")) {
        setPreviewTab("document");
        fetchProtectedBlobUrl(data.fileUrl, true)
          .then((url) => setPdfBlobUrl(url))
          .catch(() => setPdfBlobUrl(""));
      } else {
        setPreviewTab("text");
        setPdfBlobUrl("");
      }
      toast.success(
        "Resume parsed",
        "Verify or edit extracted fields before saving to MongoDB."
      );
    } catch (err) {
      toast.error("Parsing failed", getErrorMessage(err));
    } finally {
      setParsing(false);
    }
  };

  const handleSaveCandidate = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim()) {
      toast.warning("Required fields", "Candidate name and email are required.");
      return;
    }
    setSaving(true);
    try {
      const { data } = await api.post("/ai/candidates/save", {
        ...form,
        updateExistingId: updateExistingId || undefined,
        documentId: parsedResult?.documentId,
        resume: parsedResult?.fileUrl,
        parsedResumeText: parsedResult?.rawTextPreview,
      });
      toast.success(
        data.updated ? "Candidate updated" : "Candidate saved",
        `${data.candidate.name} is now in the Candidate Directory.`
      );
      navigate(`/candidates/${data.candidate._id}`);
    } catch (err) {
      if (err.response?.status === 409 && err.response?.data?.existingId) {
        setUpdateExistingId(err.response.data.existingId);
      }
      toast.error("Save failed", getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell>
      <PageHeader
        kicker="AI Intelligence"
        title="AI Resume Parser"
        description="Upload PDF or DOCX resumes, review strictly extracted fields without hallucination, detect duplicates, and save verified candidates."
      />

      <div className="space-y-6">
        {/* Upload Dropzone */}
        <Card padding="p-6">
          <div className="flex flex-col items-center justify-center rounded-panel border-2 border-dashed border-line bg-canvas/60 px-6 py-10 text-center transition-colors hover:border-brand/50">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-soft text-brand">
              <FileSearch className="h-6 w-6" />
            </div>
            <h2 className="mt-3 font-heading text-base font-bold text-navy">
              Upload Candidate Resume (PDF or DOCX)
            </h2>
            <p className="mt-1 max-w-md text-xs text-ink-muted">
              Extracts name, contact details, skills, education, work
              experience, companies, projects, and certifications strictly from
              document text. Max 5 MB.
            </p>
            <label className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-control bg-brand px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-hover">
              <Upload className="h-4 w-4" />
              {parsing ? "Parsing Resume..." : "Select PDF or DOCX File"}
              <input
                type="file"
                accept=".pdf,.docx"
                className="hidden"
                disabled={parsing}
                onChange={(e) => handleFile(e.target.files?.[0])}
              />
            </label>
          </div>
        </Card>

        {duplicates.length > 0 && (
          <div className="rounded-card border border-status-warningBorder bg-status-warningBg p-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-status-warning" />
              <div className="flex-1">
                <p className="text-sm font-bold text-ink">
                  Duplicate Candidate Detected
                </p>
                <p className="mt-0.5 text-xs text-ink-muted">
                  A candidate with matching email or phone already exists in
                  your database. You can inspect their profile or update their
                  record.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {duplicates.map((d) => (
                    <div
                      key={d._id}
                      className="flex items-center gap-2 rounded-lg border border-line bg-white px-3 py-1.5 text-xs"
                    >
                      <span className="font-semibold text-navy">{d.name}</span>
                      <span className="text-ink-muted">({d.email})</span>
                      <Link
                        to={`/candidates/${d._id}`}
                        className="font-semibold text-brand hover:underline"
                      >
                        View
                      </Link>
                      <button
                        type="button"
                        onClick={() => setUpdateExistingId(d._id)}
                        className={`rounded px-2 py-0.5 font-semibold ${
                          updateExistingId === d._id
                            ? "bg-brand text-white"
                            : "bg-brand-soft text-brand"
                        }`}
                      >
                        {updateExistingId === d._id
                          ? "Updating This Record"
                          : "Update Record"}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {parsedResult && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Editable Extracted Information */}
            <Card className="lg:col-span-7" padding="p-6">
              <CardHeader
                title="Verify & Edit Extracted Profile"
                subtitle="Only facts found in the uploaded file are prefilled. Edit before saving."
                action={
                  <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2.5 py-1 text-xs font-semibold text-brand">
                    <Sparkles className="h-3.5 w-3.5" />
                    Ready for review
                  </span>
                }
              />

              <form onSubmit={handleSaveCandidate} className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <InputField
                    label="Full name"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                  <InputField
                    label="Email"
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) =>
                      setForm({ ...form, email: e.target.value })
                    }
                  />
                  <InputField
                    label="Phone number"
                    value={form.phone}
                    onChange={(e) =>
                      setForm({ ...form, phone: e.target.value })
                    }
                  />
                  <InputField
                    label="Education"
                    value={form.education}
                    onChange={(e) =>
                      setForm({ ...form, education: e.target.value })
                    }
                  />
                </div>

                <InputField
                  label="Skills"
                  hint="Comma separated"
                  value={form.skills}
                  onChange={(e) => setForm({ ...form, skills: e.target.value })}
                />

                <TextareaField
                  label="Work experience"
                  rows={3}
                  value={form.experience}
                  onChange={(e) =>
                    setForm({ ...form, experience: e.target.value })
                  }
                />

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <InputField
                    label="Previous companies"
                    hint="Comma separated"
                    value={form.companies}
                    onChange={(e) =>
                      setForm({ ...form, companies: e.target.value })
                    }
                  />
                  <InputField
                    label="Certifications"
                    hint="Comma separated"
                    value={form.certifications}
                    onChange={(e) =>
                      setForm({ ...form, certifications: e.target.value })
                    }
                  />
                </div>

                <TextareaField
                  label="Projects"
                  hint="One per line"
                  rows={3}
                  value={form.projects}
                  onChange={(e) =>
                    setForm({ ...form, projects: e.target.value })
                  }
                />

                <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-line-subtle pt-4">
                  {updateExistingId && (
                    <Button
                      variant="secondary"
                      onClick={() => setUpdateExistingId("")}
                    >
                      Create New Instead
                    </Button>
                  )}
                  <Button type="submit" loading={saving}>
                    {updateExistingId ? (
                      <>
                        <CheckCircle2 className="h-4 w-4" />
                        Update Existing Candidate
                      </>
                    ) : (
                      <>
                        <UserPlus className="h-4 w-4" />
                        Save Candidate to MongoDB
                      </>
                    )}
                  </Button>
                </div>
              </form>
            </Card>

            {/* Resume Preview */}
            <Card className="lg:col-span-5" padding="p-5">
              <CardHeader
                title="Resume Preview"
                subtitle={parsedResult.originalName}
                action={
                  <button
                    type="button"
                    onClick={() => openProtectedFile(parsedResult.fileUrl).catch(() => {})}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
                  >
                    Open file <ExternalLink className="h-3.5 w-3.5" />
                  </button>
                }
              />

              {parsedResult.originalName?.toLowerCase().endsWith(".pdf") && (
                <div className="mb-3 inline-flex rounded-lg border border-line bg-canvas p-0.5 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setPreviewTab("document")}
                    className={`rounded-md px-2.5 py-1 ${
                      previewTab === "document"
                        ? "bg-white text-navy shadow-sm"
                        : "text-ink-muted"
                    }`}
                  >
                    PDF Viewer
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewTab("text")}
                    className={`rounded-md px-2.5 py-1 ${
                      previewTab === "text"
                        ? "bg-white text-navy shadow-sm"
                        : "text-ink-muted"
                    }`}
                  >
                    Extracted Text
                  </button>
                </div>
              )}

              {previewTab === "document" &&
              parsedResult.originalName?.toLowerCase().endsWith(".pdf") &&
              pdfBlobUrl ? (
                <iframe
                  title="Resume PDF preview"
                  src={pdfBlobUrl}
                  className="h-[540px] w-full rounded-control border border-line bg-white"
                />
              ) : (
                <div className="h-[540px] overflow-y-auto whitespace-pre-wrap rounded-control border border-line bg-canvas/60 p-4 text-xs leading-relaxed text-ink">
                  <div className="mb-2 flex items-center gap-1.5 font-semibold text-ink-muted">
                    <FileText className="h-3.5 w-3.5" />
                    Extracted Document Text
                  </div>
                  {parsedResult.rawTextPreview}
                </div>
              )}
            </Card>
          </div>
        )}
      </div>
    </AppShell>
  );
}
