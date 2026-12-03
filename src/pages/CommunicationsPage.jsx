import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Mail,
  Plus,
  RefreshCw,
  Send,
  Settings2,
} from "lucide-react";
import { AppShell, PageHeader } from "../components/layout/AppShell";
import { Button } from "../components/ui/Button";
import { Card, CardHeader } from "../components/ui/Card";
import { Modal } from "../components/ui/Modal";
import {
  EmptyState,
  ErrorState,
  FilterSelect,
  TableSkeleton,
} from "../components/ui/DataDisplay";
import {
  InputField,
  SelectField,
  TextareaField,
} from "../components/ui/FormFields";
import { useToast } from "../context/ToastContext";
import { api, formatRelativeTime, getErrorMessage } from "../lib/api";

const LOG_BADGES = {
  pending_approval:
    "bg-status-warningBg text-status-warning border-status-warningBorder",
  sent: "bg-status-successBg text-status-success border-status-successBorder",
  failed: "bg-status-dangerBg text-status-danger border-status-dangerBorder",
};

export function CommunicationsPage() {
  const toast = useToast();

  const [tab, setTab] = useState("logs"); // logs | templates
  const [logs, setLogs] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [composeOpen, setComposeOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [composeForm, setComposeForm] = useState({
    recipientEmail: "",
    recipientName: "",
    templateKey: "custom",
    subject: "",
    body: "",
    requireApproval: false,
  });

  const [editingTpl, setEditingTpl] = useState(null);
  const [savingTpl, setSavingTpl] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [logsRes, tplRes] = await Promise.all([
        api.get("/communications/logs", {
          params: statusFilter ? { status: statusFilter } : {},
        }),
        api.get("/communications/templates"),
      ]);
      setLogs(Array.isArray(logsRes.data) ? logsRes.data : []);
      setTemplates(Array.isArray(tplRes.data) ? tplRes.data : []);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load communications data."));
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleApprove = async (logId) => {
    try {
      const { data } = await api.post(`/communications/logs/${logId}/approve`);
      if (data.status === "sent") {
        toast.success("Email approved & sent", `Delivered to ${data.recipientEmail}.`);
      } else {
        toast.warning("Approved, delivery failed", data.errorMessage || "Check SMTP config.");
      }
      loadAll();
    } catch (err) {
      toast.error("Approval failed", getErrorMessage(err));
    }
  };

  const handleRetry = async (logId) => {
    try {
      const { data } = await api.post(`/communications/logs/${logId}/retry`);
      if (data.status === "sent") {
        toast.success("Email delivered", `Retry succeeded for ${data.recipientEmail}.`);
      } else {
        toast.error("Retry failed", data.errorMessage || "Check SMTP config.");
      }
      loadAll();
    } catch (err) {
      toast.error("Retry failed", getErrorMessage(err));
    }
  };

  const handleApplyTemplate = (key) => {
    const tpl = templates.find((t) => t.key === key);
    if (!tpl) {
      setComposeForm((f) => ({ ...f, templateKey: "custom" }));
      return;
    }
    setComposeForm((f) => ({
      ...f,
      templateKey: tpl.key,
      subject: tpl.subject,
      body: tpl.body,
    }));
  };

  const handleSendEmail = async (e) => {
    e.preventDefault();
    setSending(true);
    try {
      const { data } = await api.post("/communications/send", composeForm);
      if (data.status === "sent") {
        toast.success("Email sent", `Delivered to ${data.recipientEmail}.`);
      } else if (data.status === "pending_approval") {
        toast.info("Queued for approval", "Ready in the approval queue.");
      } else {
        toast.warning(
          "Saved as failed",
          data.errorMessage || "Configure SMTP env vars to deliver."
        );
      }
      setComposeOpen(false);
      setComposeForm({
        recipientEmail: "",
        recipientName: "",
        templateKey: "custom",
        subject: "",
        body: "",
        requireApproval: false,
      });
      loadAll();
    } catch (err) {
      toast.error("Failed to queue email", getErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  const handleSaveTemplate = async (e) => {
    e.preventDefault();
    if (!editingTpl) return;
    setSavingTpl(true);
    try {
      await api.put(`/communications/templates/${editingTpl.key}`, {
        subject: editingTpl.subject,
        body: editingTpl.body,
        requiresApproval: editingTpl.requiresApproval,
      });
      toast.success("Template saved", `${editingTpl.name} updated.`);
      setEditingTpl(null);
      loadAll();
    } catch (err) {
      toast.error("Save failed", getErrorMessage(err));
    } finally {
      setSavingTpl(false);
    }
  };

  return (
    <AppShell>
      <PageHeader
        kicker="Automated Communications"
        title="Email Queue & Templates"
        description="Approve candidate emails before delivery, track SMTP status, retry failed sends, and customize reusable templates."
        action={
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex rounded-control border border-line bg-white p-1">
              <button
                type="button"
                onClick={() => setTab("logs")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  tab === "logs"
                    ? "bg-navy text-white"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                <Mail className="h-3.5 w-3.5" />
                Email Queue & Logs
              </button>
              <button
                type="button"
                onClick={() => setTab("templates")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  tab === "templates"
                    ? "bg-navy text-white"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                <Settings2 className="h-3.5 w-3.5" />
                Templates
              </button>
            </div>
            <Button onClick={() => setComposeOpen(true)}>
              <Plus className="h-4 w-4" />
              Compose Email
            </Button>
          </div>
        }
      />

      {error ? (
        <ErrorState description={error} onRetry={loadAll} />
      ) : loading ? (
        <TableSkeleton rows={5} />
      ) : tab === "logs" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <FilterSelect value={statusFilter} onChange={setStatusFilter}>
              <option value="">All email statuses</option>
              <option value="pending_approval">Pending Approval</option>
              <option value="sent">Sent</option>
              <option value="failed">Failed</option>
            </FilterSelect>
            <span className="text-xs text-ink-muted">
              <strong className="text-ink tabular-nums">{logs.length}</strong>{" "}
              email record{logs.length === 1 ? "" : "s"}
            </span>
          </div>

          {logs.length === 0 ? (
            <EmptyState
              icon={Mail}
              title="No emails queued or sent yet"
              description="Pipeline updates, interview invitations, and manual messages appear here for approval and delivery tracking."
            />
          ) : (
            <div className="space-y-3">
              {logs.map((log) => (
                <Card key={log._id} padding="p-4">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                            LOG_BADGES[log.status] || ""
                          }`}
                        >
                          {log.status.replace("_", " ")}
                        </span>
                        <span className="text-xs font-semibold text-navy">
                          To: {log.recipientName ? `${log.recipientName} <${log.recipientEmail}>` : log.recipientEmail}
                        </span>
                        <span className="text-[11px] text-ink-subtle">
                          {formatRelativeTime(log.createdAt)} · {log.attempts} attempt(s)
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm font-bold text-ink">
                        {log.subject}
                      </p>
                      <p className="mt-1 whitespace-pre-wrap text-xs text-ink-muted line-clamp-3">
                        {log.body}
                      </p>
                      {log.errorMessage && (
                        <p className="mt-2 text-xs font-medium text-status-danger">
                          Delivery note: {log.errorMessage}
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {log.status === "pending_approval" && (
                        <Button
                          size="sm"
                          onClick={() => handleApprove(log._id)}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Approve & Send
                        </Button>
                      )}
                      {log.status === "failed" && (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => handleRetry(log._id)}
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          Retry Send
                        </Button>
                      )}
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {templates.map((tpl) => (
            <Card key={tpl.key} padding="p-5">
              <CardHeader
                title={tpl.name}
                subtitle={`Key: ${tpl.key} · ${
                  tpl.requiresApproval ? "Requires recruiter approval" : "Auto-sends"
                }`}
                action={
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setEditingTpl({ ...tpl })}
                  >
                    Edit Template
                  </Button>
                }
              />
              <p className="text-xs font-semibold text-navy">
                Subject: {tpl.subject}
              </p>
              <p className="mt-2 whitespace-pre-wrap rounded-control border border-line bg-canvas/50 p-3 text-xs text-ink-muted">
                {tpl.body}
              </p>
            </Card>
          ))}
        </div>
      )}

      {/* Compose Email Modal */}
      <Modal
        open={composeOpen}
        onClose={() => setComposeOpen(false)}
        title="Compose Candidate Email"
        subtitle="Use a reusable template or write a custom message."
      >
        <form onSubmit={handleSendEmail} className="space-y-4">
          <SelectField
            label="Load template (optional)"
            value={composeForm.templateKey}
            onChange={(e) => handleApplyTemplate(e.target.value)}
          >
            <option value="custom">Custom email</option>
            {templates.map((t) => (
              <option key={t.key} value={t.key}>
                {t.name}
              </option>
            ))}
          </SelectField>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <InputField
              label="Recipient name"
              placeholder="Priya Sharma"
              value={composeForm.recipientName}
              onChange={(e) =>
                setComposeForm({ ...composeForm, recipientName: e.target.value })
              }
            />
            <InputField
              label="Recipient email"
              type="email"
              required
              placeholder="candidate@example.com"
              value={composeForm.recipientEmail}
              onChange={(e) =>
                setComposeForm({
                  ...composeForm,
                  recipientEmail: e.target.value,
                })
              }
            />
          </div>
          <InputField
            label="Subject"
            required
            value={composeForm.subject}
            onChange={(e) =>
              setComposeForm({ ...composeForm, subject: e.target.value })
            }
          />
          <TextareaField
            label="Message body"
            required
            rows={6}
            value={composeForm.body}
            onChange={(e) =>
              setComposeForm({ ...composeForm, body: e.target.value })
            }
          />
          <label className="flex items-center gap-2 text-xs font-medium text-ink">
            <input
              type="checkbox"
              checked={composeForm.requireApproval}
              onChange={(e) =>
                setComposeForm({
                  ...composeForm,
                  requireApproval: e.target.checked,
                })
              }
            />
            Queue for approval before sending
          </label>
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => setComposeOpen(false)}
              disabled={sending}
            >
              Cancel
            </Button>
            <Button type="submit" loading={sending}>
              <Send className="h-4 w-4" />
              {composeForm.requireApproval ? "Queue Email" : "Send Now"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Template Modal */}
      <Modal
        open={Boolean(editingTpl)}
        onClose={() => setEditingTpl(null)}
        title={`Edit Template: ${editingTpl?.name || ""}`}
        subtitle="Supported placeholders: {{candidateName}}, {{jobTitle}}, {{status}}, {{date}}, {{time}}, {{mode}}, {{meetingLink}}"
      >
        {editingTpl && (
          <form onSubmit={handleSaveTemplate} className="space-y-4">
            <InputField
              label="Subject"
              required
              value={editingTpl.subject}
              onChange={(e) =>
                setEditingTpl({ ...editingTpl, subject: e.target.value })
              }
            />
            <TextareaField
              label="Body"
              required
              rows={7}
              value={editingTpl.body}
              onChange={(e) =>
                setEditingTpl({ ...editingTpl, body: e.target.value })
              }
            />
            <label className="flex items-center gap-2 text-xs font-medium text-ink">
              <input
                type="checkbox"
                checked={Boolean(editingTpl.requiresApproval)}
                onChange={(e) =>
                  setEditingTpl({
                    ...editingTpl,
                    requiresApproval: e.target.checked,
                  })
                }
              />
              Require recruiter approval before sending automatically
            </label>
            <div className="flex justify-end gap-2">
              <Button
                variant="secondary"
                onClick={() => setEditingTpl(null)}
                disabled={savingTpl}
              >
                Cancel
              </Button>
              <Button type="submit" loading={savingTpl}>
                Save Template
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </AppShell>
  );
}
