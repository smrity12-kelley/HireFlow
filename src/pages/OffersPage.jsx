import React, { useCallback, useEffect, useState } from "react";
import {
  Award,
  CheckCircle2,
  Eye,
  Plus,
  Send,
  XCircle,
} from "lucide-react";
import { AppShell, PageHeader } from "../components/layout/AppShell";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Modal } from "../components/ui/Modal";
import {
  EmptyState,
  ErrorState,
  TableSkeleton,
} from "../components/ui/DataDisplay";
import {
  InputField,
  SelectField,
  TextareaField,
} from "../components/ui/FormFields";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api, formatDate, getErrorMessage } from "../lib/api";

const OFFER_BADGE = {
  draft: "bg-slate-100 text-ink-muted border-line",
  pending_approval:
    "bg-status-warningBg text-status-warning border-status-warningBorder",
  approved: "bg-brand-soft text-brand border-indigo-200",
  sent: "bg-brand-soft text-brand border-indigo-200",
  accepted:
    "bg-status-successBg text-status-success border-status-successBorder",
  declined: "bg-status-dangerBg text-status-danger border-status-dangerBorder",
};

export function OffersPage() {
  const { isStaff } = useAuth();
  const toast = useToast();

  const [offers, setOffers] = useState([]);
  const [apps, setApps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    application: "",
    candidate: "",
    job: "",
    designation: "",
    compensation: "",
    bonus: "",
    joiningDate: "",
    terms: "",
    status: "pending_approval",
  });

  const [selectedOffer, setSelectedOffer] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const reqs = [api.get("/offers")];
      if (isStaff) reqs.push(api.get("/applications"));
      const [offerRes, appRes] = await Promise.all(reqs);
      setOffers(Array.isArray(offerRes.data) ? offerRes.data : []);
      if (appRes) {
        setApps(Array.isArray(appRes.data) ? appRes.data : []);
      }
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load offers."));
    } finally {
      setLoading(false);
    }
  }, [isStaff]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSelectApplication = (appId) => {
    const a = apps.find((x) => x._id === appId);
    if (!a) return;
    setForm((f) => ({
      ...f,
      application: a._id,
      candidate: a.candidate?._id || "",
      job: a.job?._id || "",
      designation: a.job?.title || "",
      compensation: a.job?.salary || "",
    }));
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post("/offers", form);
      toast.success("Offer generated", "Saved to Offer Management.");
      setCreateOpen(false);
      setForm({
        application: "",
        candidate: "",
        job: "",
        designation: "",
        compensation: "",
        bonus: "",
        joiningDate: "",
        terms: "",
        status: "pending_approval",
      });
      loadData();
    } catch (err) {
      toast.error("Create failed", getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const updateOfferStatus = async (offerId, status) => {
    try {
      const { data } = await api.put(`/offers/${offerId}`, { status });
      toast.success("Offer updated", `Status moved to ${status.replace("_", " ")}.`);
      setSelectedOffer(data);
      loadData();
    } catch (err) {
      toast.error("Update failed", getErrorMessage(err));
    }
  };

  return (
    <AppShell>
      <PageHeader
        kicker="Offer Management"
        title={isStaff ? "Offers & Approvals" : "My Job Offers"}
        description={
          isStaff
            ? "Generate compensation offers, route through approval, send to candidates, and track acceptance."
            : "Review formal offer letters extended to you and respond directly."
        }
        action={
          isStaff && (
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              Generate Offer
            </Button>
          )
        }
      />

      {error ? (
        <ErrorState description={error} onRetry={loadData} />
      ) : loading ? (
        <TableSkeleton rows={5} />
      ) : offers.length === 0 ? (
        <EmptyState
          icon={Award}
          title="No offers yet"
          description={
            isStaff
              ? "Generate an offer once a candidate is selected."
              : "Offers sent to you by hiring teams will appear here."
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {offers.map((o) => (
            <Card key={o._id} padding="p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-brand">
                    {o.job?.title || o.designation}
                  </p>
                  <h2 className="mt-1 font-heading text-lg font-bold text-navy">
                    {o.designation}
                  </h2>
                  <p className="text-xs text-ink-muted">
                    Candidate: <strong className="text-ink">{o.candidate?.name}</strong>{" "}
                    ({o.candidate?.email})
                  </p>
                </div>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${
                    OFFER_BADGE[o.status] || ""
                  }`}
                >
                  {o.status.replace("_", " ")}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 rounded-control border border-line bg-canvas/60 p-3 text-xs">
                <div>
                  <p className="text-ink-subtle">Compensation</p>
                  <p className="mt-0.5 font-bold text-navy">{o.compensation}</p>
                </div>
                <div>
                  <p className="text-ink-subtle">Joining Date</p>
                  <p className="mt-0.5 font-bold text-navy tabular-nums">
                    {o.joiningDate}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line-subtle pt-4">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setSelectedOffer(o)}
                >
                  <Eye className="h-3.5 w-3.5" />
                  View Offer Letter & History
                </Button>

                {isStaff ? (
                  <div className="flex flex-wrap gap-1.5">
                    {["draft", "pending_approval"].includes(o.status) && (
                      <Button
                        size="sm"
                        onClick={() => updateOfferStatus(o._id, "approved")}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Approve
                      </Button>
                    )}
                    {o.status === "approved" && (
                      <Button
                        size="sm"
                        onClick={() => updateOfferStatus(o._id, "sent")}
                      >
                        <Send className="h-3.5 w-3.5" />
                        Send to Candidate
                      </Button>
                    )}
                  </div>
                ) : (
                  o.status === "sent" && (
                    <div className="flex gap-1.5">
                      <Button
                        variant="success"
                        size="sm"
                        onClick={() => updateOfferStatus(o._id, "accepted")}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Accept
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => updateOfferStatus(o._id, "declined")}
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Decline
                      </Button>
                    </div>
                  )
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Create Offer Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Generate Employment Offer"
        subtitle="Select an application to populate candidate and position details."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <SelectField
            label="Candidate & Application"
            required
            value={form.application}
            onChange={(e) => handleSelectApplication(e.target.value)}
          >
            <option value="">Select candidate application...</option>
            {apps.map((a) => (
              <option key={a._id} value={a._id}>
                {a.candidate?.name} — {a.job?.title} ({a.status})
              </option>
            ))}
          </SelectField>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <InputField
              label="Designation"
              required
              value={form.designation}
              onChange={(e) =>
                setForm({ ...form, designation: e.target.value })
              }
            />
            <InputField
              label="Base Compensation"
              required
              placeholder="₹24 LPA"
              value={form.compensation}
              onChange={(e) =>
                setForm({ ...form, compensation: e.target.value })
              }
            />
            <InputField
              label="Joining bonus / Equity"
              placeholder="₹2L signing bonus"
              value={form.bonus}
              onChange={(e) => setForm({ ...form, bonus: e.target.value })}
            />
            <InputField
              label="Joining date"
              type="date"
              required
              value={form.joiningDate}
              onChange={(e) =>
                setForm({ ...form, joiningDate: e.target.value })
              }
            />
          </div>
          <SelectField
            label="Initial workflow status"
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value })}
          >
            <option value="draft">Draft</option>
            <option value="pending_approval">Pending Approval</option>
          </SelectField>
          <TextareaField
            label="Offer terms & notes"
            rows={4}
            placeholder="Probation period, work location, benefits summary..."
            value={form.terms}
            onChange={(e) => setForm({ ...form, terms: e.target.value })}
          />
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => setCreateOpen(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save Offer
            </Button>
          </div>
        </form>
      </Modal>

      {/* Offer Document & History Modal */}
      <Modal
        open={Boolean(selectedOffer)}
        onClose={() => setSelectedOffer(null)}
        title="Formal Offer Summary"
        maxWidth="max-w-2xl"
      >
        {selectedOffer && (
          <div className="space-y-5">
            <div className="rounded-panel border border-line bg-canvas/50 p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-line pb-3">
                <div>
                  <p className="font-heading text-lg font-bold text-navy">
                    HireFlow Offer of Employment
                  </p>
                  <p className="text-xs text-ink-muted">
                    Prepared for {selectedOffer.candidate?.name} (
                    {selectedOffer.candidate?.email})
                  </p>
                </div>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${
                    OFFER_BADGE[selectedOffer.status] || ""
                  }`}
                >
                  {selectedOffer.status.replace("_", " ")}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <span className="text-xs text-ink-muted">Designation</span>
                  <p className="font-semibold text-navy">
                    {selectedOffer.designation}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-ink-muted">Compensation</span>
                  <p className="font-semibold text-navy">
                    {selectedOffer.compensation}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-ink-muted">Bonus / Equity</span>
                  <p className="font-semibold text-ink">
                    {selectedOffer.bonus || "Standard package"}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-ink-muted">Joining Date</span>
                  <p className="font-semibold text-ink tabular-nums">
                    {selectedOffer.joiningDate}
                  </p>
                </div>
              </div>

              {selectedOffer.terms && (
                <div className="border-t border-line pt-3 text-xs leading-relaxed text-ink">
                  <strong className="block text-ink-muted mb-1">
                    Terms & Notes
                  </strong>
                  {selectedOffer.terms}
                </div>
              )}
            </div>

            {selectedOffer.history?.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-bold uppercase tracking-wider text-ink-muted">
                  Offer History
                </p>
                <div className="space-y-2 rounded-control border border-line p-3.5 text-xs">
                  {[...selectedOffer.history].reverse().map((h, i) => (
                    <div key={i} className="flex justify-between gap-2">
                      <span>
                        <strong className="text-navy">{h.action}</strong> —{" "}
                        {h.actorName || "System"}
                      </span>
                      <span className="text-ink-subtle">
                        {formatDate(h.at)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </AppShell>
  );
}
