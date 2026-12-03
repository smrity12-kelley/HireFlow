import React, { useCallback, useEffect, useState } from "react";
import {
  Download,
  Eye,
  FileText,
  FolderLock,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { AppShell, PageHeader } from "../components/layout/AppShell";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Modal } from "../components/ui/Modal";
import {
  EmptyState,
  ErrorState,
  FilterSelect,
  TableSkeleton,
} from "../components/ui/DataDisplay";
import { InputField, SelectField } from "../components/ui/FormFields";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api, formatDate, getErrorMessage } from "../lib/api";

const CATEGORIES = [
  { value: "resume", label: "Resume" },
  { value: "candidate_doc", label: "Candidate Document" },
  { value: "interview_doc", label: "Interview Document" },
  { value: "offer_letter", label: "Offer Letter" },
];

export function DocumentsPage() {
  const { isStaff } = useAuth();
  const toast = useToast();

  const [docs, setDocs] = useState([]);
  const [candidates, setCandidates] = useState([]);
  const [categoryFilter, setCategoryFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [form, setForm] = useState({
    title: "",
    category: "candidate_doc",
    ownerId: "",
    file: null,
  });

  const [previewUrl, setPreviewUrl] = useState("");
  const [previewTitle, setPreviewTitle] = useState("");

  const loadDocs = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const reqs = [
        api.get("/documents", {
          params: categoryFilter ? { category: categoryFilter } : {},
        }),
      ];
      if (isStaff) reqs.push(api.get("/candidates"));
      const [docsRes, candRes] = await Promise.all(reqs);
      setDocs(Array.isArray(docsRes.data) ? docsRes.data : []);
      if (candRes) {
        setCandidates(Array.isArray(candRes.data) ? candRes.data : []);
      }
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load documents."));
    } finally {
      setLoading(false);
    }
  }, [categoryFilter, isStaff]);

  useEffect(() => {
    loadDocs();
  }, [loadDocs]);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!form.file) {
      toast.warning("File required", "Select a file to upload.");
      return;
    }
    if (form.file.size > 5 * 1024 * 1024) {
      toast.error("File too large", "Maximum file size is 5 MB.");
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", form.file);
      fd.append("title", form.title.trim() || form.file.name);
      fd.append("category", form.category);
      if (isStaff && form.ownerId) {
        fd.append("ownerId", form.ownerId);
      }
      await api.post("/documents", fd);
      toast.success("Document stored", "Saved to secure private vault.");
      setUploadOpen(false);
      setForm({ title: "", category: "candidate_doc", ownerId: "", file: null });
      loadDocs();
    } catch (err) {
      toast.error("Upload failed", getErrorMessage(err));
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (doc, inline = false) => {
    try {
      const res = await api.get(`/documents/${doc._id}/download`, {
        params: inline ? { inline: "true" } : {},
        responseType: "blob",
      });
      const blob = new Blob([res.data], {
        type: doc.mimetype || "application/octet-stream",
      });
      const url = window.URL.createObjectURL(blob);
      if (inline) {
        setPreviewTitle(doc.title);
        setPreviewUrl(url);
      } else {
        const a = document.createElement("a");
        a.href = url;
        a.download = doc.originalName || doc.title;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
      }
    } catch (err) {
      toast.error("Access failed", getErrorMessage(err));
    }
  };

  const handleDelete = async (docId) => {
    try {
      await api.delete(`/documents/${docId}`);
      toast.success("Document removed");
      loadDocs();
    } catch (err) {
      toast.error("Delete failed", getErrorMessage(err));
    }
  };

  return (
    <AppShell>
      <PageHeader
        kicker="Secure Storage"
        title="Document Vault"
        description="Role-protected storage for resumes, candidate verification files, interview notes, and offer letters."
        action={
          <Button onClick={() => setUploadOpen(true)}>
            <Plus className="h-4 w-4" />
            Upload Document
          </Button>
        }
      />

      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <FilterSelect value={categoryFilter} onChange={setCategoryFilter}>
            <option value="">All document categories</option>
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </FilterSelect>
          <span className="text-xs text-ink-muted">
            <strong className="text-ink tabular-nums">{docs.length}</strong>{" "}
            protected file{docs.length === 1 ? "" : "s"}
          </span>
        </div>

        {error ? (
          <ErrorState description={error} onRetry={loadDocs} />
        ) : loading ? (
          <TableSkeleton rows={5} />
        ) : docs.length === 0 ? (
          <EmptyState
            icon={FolderLock}
            title="No documents stored"
            description="Upload PDF, DOCX, DOC, PNG, or JPG files up to 5 MB with strict permission checks."
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {docs.map((doc) => (
              <Card key={doc._id} padding="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-brand-soft text-brand">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-heading text-sm font-bold text-navy">
                        {doc.title}
                      </p>
                      <p className="text-xs text-ink-muted">
                        {CATEGORIES.find((c) => c.value === doc.category)
                          ?.label || doc.category}{" "}
                        · {Math.max(1, Math.round((doc.size || 0) / 1024))} KB
                      </p>
                      <p className="mt-1 text-[11px] text-ink-subtle">
                        Owner: {doc.owner?.name || "User"} ·{" "}
                        {formatDate(doc.createdAt)}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-line-subtle pt-3.5">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleDownload(doc, true)}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Preview
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleDownload(doc, false)}
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => handleDelete(doc._id)}
                    aria-label="Delete document"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Upload Modal */}
      <Modal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        title="Upload Protected Document"
        subtitle="Files are stored outside public directories and served only to authorized owners/recruiters."
      >
        <form onSubmit={handleUpload} className="space-y-4">
          <InputField
            label="Document title"
            required
            placeholder="Signed Offer Letter / Portfolio"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
          <SelectField
            label="Category"
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
          >
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </SelectField>
          {isStaff && candidates.length > 0 && (
            <SelectField
              label="Candidate owner (optional)"
              value={form.ownerId}
              onChange={(e) => setForm({ ...form, ownerId: e.target.value })}
            >
              <option value="">My workspace</option>
              {candidates.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name} ({c.email})
                </option>
              ))}
            </SelectField>
          )}
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-control border border-dashed border-line bg-canvas px-4 py-4 text-xs font-semibold text-brand hover:border-brand">
            <Upload className="h-4 w-4" />
            {form.file ? form.file.name : "Select PDF, DOC, DOCX, PNG, or JPG"}
            <input
              type="file"
              accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
              className="hidden"
              onChange={(e) =>
                setForm({ ...form, file: e.target.files?.[0] || null })
              }
            />
          </label>
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => setUploadOpen(false)}
              disabled={uploading}
            >
              Cancel
            </Button>
            <Button type="submit" loading={uploading}>
              Upload Securely
            </Button>
          </div>
        </form>
      </Modal>

      {/* Preview Modal */}
      <Modal
        open={Boolean(previewUrl)}
        onClose={() => {
          window.URL.revokeObjectURL(previewUrl);
          setPreviewUrl("");
        }}
        title={previewTitle || "Document Preview"}
        maxWidth="max-w-3xl"
      >
        {previewUrl && (
          <iframe
            title="Secure document preview"
            src={previewUrl}
            className="h-[520px] w-full rounded-control border border-line bg-white"
          />
        )}
      </Modal>
    </AppShell>
  );
}
