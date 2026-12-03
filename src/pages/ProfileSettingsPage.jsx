import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  CheckCircle2,
  ExternalLink,
  FileText,
  KeyRound,
  LogOut,
  Mail,
  Moon,
  Phone,
  ShieldCheck,
  Sun,
  Upload,
} from "lucide-react";
import { AppShell, PageHeader } from "../components/layout/AppShell";
import { Button } from "../components/ui/Button";
import { Card, CardHeader } from "../components/ui/Card";
import { RoleBadge } from "../components/ui/Badge";
import { ErrorState, Skeleton } from "../components/ui/DataDisplay";
import { InputField, PasswordField } from "../components/ui/FormFields";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { useToast } from "../context/ToastContext";
import {
  api,
  getErrorMessage,
  getInitials,
  openProtectedFile,
} from "../lib/api";

export function ProfileSettingsPage() {
  const { isStaff, logout, updateUserState } = useAuth();
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();
  const toast = useToast();

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    name: "",
    phone: "",
    skills: "",
    education: "",
    experience: "",
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingResume, setUploadingResume] = useState(false);

  const [pwForm, setPwForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [pwErrors, setPwErrors] = useState({});
  const [savingPw, setSavingPw] = useState(false);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/users/me");
      setProfile(data);
      updateUserState(data);
      setForm({
        name: data.name || "",
        phone: data.phone || "",
        skills: Array.isArray(data.skills) ? data.skills.join(", ") : "",
        education: data.education || "",
        experience: data.experience || "",
      });
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load profile details."));
    } finally {
      setLoading(false);
    }
  }, [updateUserState]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.warning("Name required", "Your display name cannot be empty.");
      return;
    }
    setSavingProfile(true);
    try {
      const payload = {
        name: form.name.trim(),
        phone: form.phone.trim(),
      };
      if (!isStaff) {
        payload.skills = form.skills
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        payload.education = form.education.trim();
        payload.experience = form.experience.trim();
      }
      const { data } = await api.put("/users/me", payload);
      setProfile(data);
      updateUserState(data);
      toast.success("Profile saved", "Your account details have been updated.");
    } catch (err) {
      toast.error("Save failed", getErrorMessage(err));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleResumeUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("File too large", "Maximum resume file size is 5 MB.");
      return;
    }
    setUploadingResume(true);
    try {
      const fd = new FormData();
      fd.append("resume", file);
      const { data } = await api.post("/users/resume", fd);
      setProfile((prev) => (prev ? { ...prev, resume: data.resume } : prev));
      toast.success("Resume uploaded", "Your latest resume is attached.");
    } catch (err) {
      toast.error("Upload failed", getErrorMessage(err));
    } finally {
      setUploadingResume(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (!pwForm.currentPassword) {
      nextErrors.currentPassword = "Enter your current password.";
    }
    if (!pwForm.newPassword || pwForm.newPassword.length < 6) {
      nextErrors.newPassword = "New password must be at least 6 characters.";
    }
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      nextErrors.confirmPassword = "Passwords do not match.";
    }
    setPwErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSavingPw(true);
    try {
      await api.put("/users/me/password", {
        currentPassword: pwForm.currentPassword,
        newPassword: pwForm.newPassword,
      });
      setPwForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      toast.success(
        "Password updated",
        "Your account password was changed successfully."
      );
    } catch (err) {
      toast.error("Password update failed", getErrorMessage(err));
    } finally {
      setSavingPw(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <AppShell>
      <PageHeader
        kicker="Account & Security"
        title="Profile & Settings"
        description="Manage your personal information, workspace appearance, resume, and account security."
        action={
          <Button variant="danger" onClick={handleLogout}>
            <LogOut className="h-4 w-4" />
            Sign out
          </Button>
        }
      />

      {error ? (
        <ErrorState description={error} onRetry={loadProfile} />
      ) : loading || !profile ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Skeleton className="h-72 rounded-card lg:col-span-4" />
          <Skeleton className="h-96 rounded-card lg:col-span-8" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <aside className="space-y-5 lg:col-span-4">
            <Card padding="p-0 overflow-hidden">
              <div className="h-20 bg-navy" />
              <div className="px-6 pb-6 text-center">
                <div className="-mt-10 mx-auto flex h-20 w-20 items-center justify-center rounded-panel border-4 border-white bg-brand-soft font-heading text-2xl font-extrabold text-brand shadow-sm">
                  {getInitials(profile.name)}
                </div>
                <h2 className="mt-3 font-heading text-lg font-bold text-navy">
                  {profile.name}
                </h2>
                <p className="text-sm text-ink-muted">{profile.email}</p>
                <div className="mt-2.5 flex justify-center">
                  <RoleBadge role={profile.role} />
                </div>

                <div className="mt-5 space-y-2.5 border-t border-line-subtle pt-4 text-left text-xs text-ink-muted">
                  <div className="flex items-center gap-2.5">
                    <Mail className="h-4 w-4 text-ink-subtle" />
                    <span className="truncate">{profile.email}</span>
                  </div>
                  {profile.phone && (
                    <div className="flex items-center gap-2.5">
                      <Phone className="h-4 w-4 text-ink-subtle" />
                      <span>{profile.phone}</span>
                    </div>
                  )}
                  <div className="flex items-center gap-2.5">
                    <ShieldCheck className="h-4 w-4 text-status-success" />
                    <span>JWT session active</span>
                  </div>
                </div>
              </div>
            </Card>

            {/* Appearance Toggle Card */}
            <Card padding="p-5">
              <CardHeader
                title="Appearance"
                subtitle="Light theme is default; switch anytime."
              />
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setTheme("light")}
                  className={`flex items-center justify-center gap-2 rounded-control border px-3 py-2.5 text-xs font-semibold transition-colors ${
                    theme === "light"
                      ? "border-brand bg-brand-soft text-brand"
                      : "border-line bg-canvas text-ink-muted hover:text-ink"
                  }`}
                >
                  <Sun className="h-4 w-4" />
                  Light
                </button>
                <button
                  type="button"
                  onClick={() => setTheme("dark")}
                  className={`flex items-center justify-center gap-2 rounded-control border px-3 py-2.5 text-xs font-semibold transition-colors ${
                    theme === "dark"
                      ? "border-brand bg-brand-soft text-brand"
                      : "border-line bg-canvas text-ink-muted hover:text-ink"
                  }`}
                >
                  <Moon className="h-4 w-4" />
                  Dark
                </button>
              </div>
            </Card>
          </aside>

          <div className="space-y-6 lg:col-span-8">
            <Card padding="p-6">
              <CardHeader
                title="Personal Information"
                subtitle={
                  isStaff
                    ? "Keep your recruiter contact details current."
                    : "Complete your profile so hiring teams can evaluate your fit quickly."
                }
              />
              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <InputField
                    label="Full name"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                  <InputField
                    label="Phone number"
                    placeholder="+91 98765 43210"
                    value={form.phone}
                    onChange={(e) =>
                      setForm({ ...form, phone: e.target.value })
                    }
                  />
                </div>

                {!isStaff && (
                  <>
                    <InputField
                      label="Skills"
                      hint="Comma separated"
                      placeholder="React, Node.js, TypeScript, MongoDB"
                      value={form.skills}
                      onChange={(e) =>
                        setForm({ ...form, skills: e.target.value })
                      }
                    />
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <InputField
                        label="Education"
                        placeholder="B.Tech in Computer Science"
                        value={form.education}
                        onChange={(e) =>
                          setForm({ ...form, education: e.target.value })
                        }
                      />
                      <InputField
                        label="Experience"
                        placeholder="2 years · Frontend Developer"
                        value={form.experience}
                        onChange={(e) =>
                          setForm({ ...form, experience: e.target.value })
                        }
                      />
                    </div>
                  </>
                )}

                <div className="flex justify-end pt-2">
                  <Button type="submit" loading={savingProfile}>
                    <CheckCircle2 className="h-4 w-4" />
                    Save Profile
                  </Button>
                </div>
              </form>

              {!isStaff && (
                <div className="mt-6 border-t border-line-subtle pt-6">
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-control bg-brand-soft text-brand">
                        <FileText className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-ink">
                          Resume Document
                        </p>
                        <p className="text-xs text-ink-muted">
                          {profile.resume
                            ? "Resume uploaded and linked to your applications"
                            : "PDF, DOC, or DOCX · Max 5 MB"}
                        </p>
                      </div>
                    </div>

                    <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-control border border-line bg-white px-4 py-2 text-sm font-medium text-brand transition-colors hover:bg-canvas">
                      <Upload className="h-4 w-4" />
                      {uploadingResume
                        ? "Uploading..."
                        : profile.resume
                        ? "Replace Resume"
                        : "Upload Resume"}
                      <input
                        type="file"
                        accept=".pdf,.doc,.docx"
                        className="hidden"
                        disabled={uploadingResume}
                        onChange={handleResumeUpload}
                      />
                    </label>
                  </div>

                  {profile.resume && (
                    <button
                      type="button"
                      onClick={() =>
                        openProtectedFile(profile.resume).catch(() =>
                          toast.error("Unable to open resume")
                        )
                      }
                      className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-brand hover:underline"
                    >
                      View current resume
                      <ExternalLink className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              )}
            </Card>

            <Card padding="p-6">
              <CardHeader
                title="Account Security"
                subtitle="Update your password to keep your workspace secure."
              />
              <form onSubmit={handleChangePassword} className="space-y-4">
                <PasswordField
                  label="Current password"
                  required
                  value={pwForm.currentPassword}
                  error={pwErrors.currentPassword}
                  onChange={(e) => {
                    setPwForm({ ...pwForm, currentPassword: e.target.value });
                    if (pwErrors.currentPassword)
                      setPwErrors({ ...pwErrors, currentPassword: "" });
                  }}
                />
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <PasswordField
                    label="New password"
                    required
                    placeholder="Minimum 6 characters"
                    value={pwForm.newPassword}
                    error={pwErrors.newPassword}
                    onChange={(e) => {
                      setPwForm({ ...pwForm, newPassword: e.target.value });
                      if (pwErrors.newPassword)
                        setPwErrors({ ...pwErrors, newPassword: "" });
                    }}
                  />
                  <PasswordField
                    label="Confirm new password"
                    required
                    placeholder="Re-enter new password"
                    value={pwForm.confirmPassword}
                    error={pwErrors.confirmPassword}
                    onChange={(e) => {
                      setPwForm({ ...pwForm, confirmPassword: e.target.value });
                      if (pwErrors.confirmPassword)
                        setPwErrors({ ...pwErrors, confirmPassword: "" });
                    }}
                  />
                </div>
                <div className="flex justify-end pt-2">
                  <Button type="submit" variant="navy" loading={savingPw}>
                    <KeyRound className="h-4 w-4" />
                    Update Password
                  </Button>
                </div>
              </form>
            </Card>
          </div>
        </div>
      )}
    </AppShell>
  );
}
