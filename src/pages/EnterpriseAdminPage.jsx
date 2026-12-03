import React, { useCallback, useEffect, useState } from "react";
import {
  Building2,
  CheckCircle2,
  CreditCard,
  Plug,
  ShieldAlert,
  UserPlus,
  Users,
} from "lucide-react";
import { AppShell, PageHeader } from "../components/layout/AppShell";
import { Button } from "../components/ui/Button";
import { Card, CardHeader } from "../components/ui/Card";
import { RoleBadge } from "../components/ui/Badge";
import { Modal } from "../components/ui/Modal";
import {
  DataTable,
  ErrorState,
  FilterSelect,
  TableSkeleton,
} from "../components/ui/DataDisplay";
import {
  InputField,
  PasswordField,
  SelectField,
  TextareaField,
} from "../components/ui/FormFields";
import { useToast } from "../context/ToastContext";
import { api, formatRelativeTime, getErrorMessage } from "../lib/api";

const STAFF_ROLE_OPTIONS = [
  { value: "company_admin", label: "Company Admin" },
  { value: "hr_manager", label: "HR Manager" },
  { value: "hr", label: "HR Recruiter" },
  { value: "recruiter", label: "Recruiter" },
  { value: "interviewer", label: "Interviewer" },
];

export function EnterpriseAdminPage() {
  const toast = useToast();

  const [tab, setTab] = useState("workspace"); // workspace | team | audit | integrations
  const [workspace, setWorkspace] = useState(null);
  const [team, setTeam] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [companyForm, setCompanyForm] = useState({
    name: "",
    industry: "",
    website: "",
    size: "",
    location: "",
    description: "",
  });
  const [savingCompany, setSavingCompany] = useState(false);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [inviteForm, setInviteForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "recruiter",
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [wsRes, teamRes, logsRes] = await Promise.all([
        api.get("/enterprise/workspace"),
        api.get("/enterprise/team"),
        api.get("/enterprise/audit-logs").catch(() => ({ data: [] })),
      ]);
      setWorkspace(wsRes.data);
      const c = wsRes.data?.company || {};
      setCompanyForm({
        name: c.name || "",
        industry: c.industry || "",
        website: c.website || "",
        size: c.size || "",
        location: c.location || "",
        description: c.description || "",
      });
      setTeam(Array.isArray(teamRes.data) ? teamRes.data : []);
      setAuditLogs(Array.isArray(logsRes.data) ? logsRes.data : []);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load enterprise workspace."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveCompany = async (e) => {
    e.preventDefault();
    setSavingCompany(true);
    try {
      await api.put("/enterprise/workspace", companyForm);
      toast.success("Workspace updated", "Company profile saved.");
      loadAll();
    } catch (err) {
      toast.error("Save failed", getErrorMessage(err));
    } finally {
      setSavingCompany(false);
    }
  };

  const handlePlanSelect = async (plan) => {
    try {
      await api.put("/enterprise/workspace", { plan });
      toast.success("Plan updated", `Switched workspace to ${plan} plan.`);
      loadAll();
    } catch (err) {
      toast.error("Plan change failed", getErrorMessage(err));
    }
  };

  const handleInviteMember = async (e) => {
    e.preventDefault();
    setInviting(true);
    try {
      await api.post("/enterprise/team", inviteForm);
      toast.success("Member added", `${inviteForm.name} added to workspace.`);
      setInviteOpen(false);
      setInviteForm({ name: "", email: "", password: "", role: "recruiter" });
      loadAll();
    } catch (err) {
      toast.error("Invite failed", getErrorMessage(err));
    } finally {
      setInviting(false);
    }
  };

  const handleRoleChange = async (memberId, role) => {
    try {
      await api.put(`/enterprise/team/${memberId}/role`, { role });
      toast.success("Role updated");
      loadAll();
    } catch (err) {
      toast.error("Role update failed", getErrorMessage(err));
    }
  };

  const company = workspace?.company || {};
  const usage = workspace?.usage || {};
  const limits = company.limits || {};
  const plans = workspace?.plans || {};
  const integrationsEnv = workspace?.integrationsEnv || [];

  const auditColumns = [
    {
      key: "action",
      label: "Event",
      render: (l) => (
        <span className="rounded bg-brand-soft px-2 py-0.5 text-xs font-semibold text-brand">
          {l.action}
        </span>
      ),
    },
    {
      key: "actorName",
      label: "Actor",
      render: (l) => (
        <div>
          <p className="font-semibold text-navy">{l.actorName || "System"}</p>
          <p className="text-xs text-ink-muted">{l.actorEmail || l.actorRole}</p>
        </div>
      ),
    },
    {
      key: "details",
      label: "Details",
      render: (l) => <span className="text-xs text-ink">{l.details}</span>,
    },
    {
      key: "createdAt",
      label: "Timestamp",
      render: (l) => (
        <span className="text-xs text-ink-muted">
          {formatRelativeTime(l.createdAt)}
        </span>
      ),
    },
  ];

  return (
    <AppShell>
      <PageHeader
        kicker="Enterprise SaaS"
        title="Workspace, RBAC & Security"
        description="Manage company tenant settings, subscription limits, granular team roles, audit logs, and external integrations."
      />

      {/* Tabs */}
      <div className="mb-6 flex flex-wrap gap-2">
        {[
          { id: "workspace", label: "Workspace & Plan", icon: Building2 },
          { id: "team", label: "Team & RBAC", icon: Users },
          { id: "audit", label: "Audit Logs", icon: ShieldAlert },
          { id: "integrations", label: "Integrations", icon: Plug },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-2 rounded-control border px-3.5 py-2 text-xs font-semibold transition-colors ${
              tab === id
                ? "border-navy bg-navy text-white"
                : "border-line bg-surface text-ink-muted hover:text-ink"
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {error ? (
        <ErrorState description={error} onRetry={loadAll} />
      ) : loading ? (
        <TableSkeleton rows={6} />
      ) : tab === "workspace" ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7" padding="p-6">
            <CardHeader
              title="Company Workspace Profile"
              subtitle={`Tenant slug: ${company.slug || "default"}`}
            />
            <form onSubmit={handleSaveCompany} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <InputField
                  label="Company name"
                  required
                  value={companyForm.name}
                  onChange={(e) =>
                    setCompanyForm({ ...companyForm, name: e.target.value })
                  }
                />
                <InputField
                  label="Industry"
                  value={companyForm.industry}
                  onChange={(e) =>
                    setCompanyForm({ ...companyForm, industry: e.target.value })
                  }
                />
                <InputField
                  label="Website"
                  placeholder="https://company.com"
                  value={companyForm.website}
                  onChange={(e) =>
                    setCompanyForm({ ...companyForm, website: e.target.value })
                  }
                />
                <InputField
                  label="Company size"
                  placeholder="50–200 employees"
                  value={companyForm.size}
                  onChange={(e) =>
                    setCompanyForm({ ...companyForm, size: e.target.value })
                  }
                />
              </div>
              <InputField
                label="Headquarters / Location"
                value={companyForm.location}
                onChange={(e) =>
                  setCompanyForm({ ...companyForm, location: e.target.value })
                }
              />
              <TextareaField
                label="Company overview"
                rows={3}
                value={companyForm.description}
                onChange={(e) =>
                  setCompanyForm({ ...companyForm, description: e.target.value })
                }
              />
              <div className="flex justify-end">
                <Button type="submit" loading={savingCompany}>
                  <CheckCircle2 className="h-4 w-4" />
                  Save Workspace
                </Button>
              </div>
            </form>
          </Card>

          <div className="space-y-5 lg:col-span-5">
            <Card padding="p-5">
              <CardHeader
                title="Usage & Plan Limits"
                subtitle={`Current plan: ${String(
                  company.plan || "starter"
                ).toUpperCase()}`}
              />
              <div className="space-y-3 text-xs">
                {[
                  ["Jobs Created", usage.jobsUsed || 0, limits.maxJobs || 10],
                  [
                    "Team Members",
                    usage.membersUsed || 0,
                    limits.maxTeamMembers || 5,
                  ],
                  [
                    "Total Candidates",
                    usage.candidatesUsed || 0,
                    limits.maxCandidates || 200,
                  ],
                ].map(([label, used, max]) => {
                  const pct = Math.min(100, Math.round((used / max) * 100));
                  return (
                    <div key={label} className="space-y-1">
                      <div className="flex justify-between font-semibold">
                        <span className="text-ink">{label}</span>
                        <span className="text-navy tabular-nums">
                          {used} / {max >= 99999 ? "Unlimited" : max}
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-brand"
                          style={{ width: `${Math.max(4, pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>

            <Card padding="p-5">
              <CardHeader
                title="Subscription Plans"
                subtitle="Billing-ready plan tiers"
                action={<CreditCard className="h-4 w-4 text-brand" />}
              />
              <div className="space-y-2.5">
                {Object.entries(plans).map(([key, p]) => {
                  const active = company.plan === key;
                  return (
                    <div
                      key={key}
                      className={`flex items-center justify-between rounded-control border p-3 ${
                        active
                          ? "border-brand bg-brand-soft/40"
                          : "border-line bg-canvas/50"
                      }`}
                    >
                      <div>
                        <p className="text-sm font-bold capitalize text-navy">
                          {key} ·{" "}
                          <span className="text-brand">{p.priceLabel}</span>
                        </p>
                        <p className="text-[11px] text-ink-muted">
                          {p.maxJobs >= 99999 ? "Unlimited" : p.maxJobs} jobs ·{" "}
                          {p.maxTeamMembers >= 99999
                            ? "Unlimited"
                            : p.maxTeamMembers}{" "}
                          team seats
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant={active ? "secondary" : "primary"}
                        disabled={active}
                        onClick={() => handlePlanSelect(key)}
                      >
                        {active ? "Active" : "Switch"}
                      </Button>
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>
        </div>
      ) : tab === "team" ? (
        <Card padding="p-5">
          <CardHeader
            title="Workspace Members & Permissions"
            subtitle="Backend-enforced RBAC across Company Admin, HR Manager, Recruiter, and Interviewer roles."
            action={
              <Button size="sm" onClick={() => setInviteOpen(true)}>
                <UserPlus className="h-3.5 w-3.5" />
                Add Team Member
              </Button>
            }
          />
          <div className="divide-y divide-line-subtle">
            {team.map((m) => (
              <div
                key={m._id}
                className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0"
              >
                <div>
                  <p className="text-sm font-bold text-navy">{m.name}</p>
                  <p className="text-xs text-ink-muted">{m.email}</p>
                </div>
                <div className="flex items-center gap-2.5">
                  <RoleBadge role={m.role} />
                  {m.role !== "super_admin" && (
                    <FilterSelect
                      value={m.role}
                      onChange={(r) => handleRoleChange(m._id, r)}
                    >
                      {STAFF_ROLE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </FilterSelect>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      ) : tab === "audit" ? (
        <Card padding="p-5">
          <CardHeader
            title="Audit & Login Activity Logs"
            subtitle="Immutable log of logins, password changes, role updates, jobs, and pipeline transitions."
          />
          <DataTable columns={auditColumns} data={auditLogs} />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {integrationsEnv.map((intg) => (
            <Card key={intg.id} padding="p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-brand">
                    {intg.category}
                  </p>
                  <h3 className="mt-1 font-heading text-base font-bold text-navy">
                    {intg.name}
                  </h3>
                  <p className="mt-1 text-xs text-ink-muted">
                    {intg.description}
                  </p>
                </div>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                    intg.configured
                      ? "border-status-successBorder bg-status-successBg text-status-success"
                      : "border-line bg-canvas text-ink-muted"
                  }`}
                >
                  {intg.configured ? "Env Configured" : "Credentials Needed"}
                </span>
              </div>
              <p className="mt-3 text-[11px] text-ink-subtle">
                Backend env keys: {intg.envRequired.join(", ")}
              </p>
            </Card>
          ))}
        </div>
      )}

      {/* Invite Team Member Modal */}
      <Modal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="Add Workspace Team Member"
        subtitle="Creates a role-scoped user inside your company tenant."
      >
        <form onSubmit={handleInviteMember} className="space-y-4">
          <InputField
            label="Full name"
            required
            value={inviteForm.name}
            onChange={(e) =>
              setInviteForm({ ...inviteForm, name: e.target.value })
            }
          />
          <InputField
            label="Work email"
            type="email"
            required
            value={inviteForm.email}
            onChange={(e) =>
              setInviteForm({ ...inviteForm, email: e.target.value })
            }
          />
          <PasswordField
            label="Temporary password"
            required
            value={inviteForm.password}
            onChange={(e) =>
              setInviteForm({ ...inviteForm, password: e.target.value })
            }
          />
          <SelectField
            label="Assigned role"
            value={inviteForm.role}
            onChange={(e) =>
              setInviteForm({ ...inviteForm, role: e.target.value })
            }
          >
            {STAFF_ROLE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </SelectField>
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => setInviteOpen(false)}
              disabled={inviting}
            >
              Cancel
            </Button>
            <Button type="submit" loading={inviting}>
              Add Member
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
