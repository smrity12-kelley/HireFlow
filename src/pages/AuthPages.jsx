import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BriefcaseBusiness,
  CalendarCheck,
  CheckCircle2,
  ShieldCheck,
  Users,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { getErrorMessage } from "../lib/api";
import { Button } from "../components/ui/Button";
import {
  InputField,
  PasswordField,
  SelectField,
} from "../components/ui/FormFields";

export function AuthPage({ mode = "login" }) {
  const isRegister = mode === "register";
  const navigate = useNavigate();
  const { login, register } = useAuth();
  const toast = useToast();

  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "candidate",
    companyName: "",
  });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const validate = () => {
    const next = {};
    if (isRegister && form.name.trim().length < 2) {
      next.name = "Please enter your full name (at least 2 characters).";
    }
    if (!form.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      next.email = "Please enter a valid email address.";
    }
    if (!form.password || form.password.length < 6) {
      next.password = "Password must be at least 6 characters.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError("");
    if (!validate()) return;

    setSubmitting(true);
    try {
      if (isRegister) {
        await register({
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
          role: form.role,
          companyName: form.role !== "candidate" ? form.companyName.trim() : "",
        });
        toast.success("Account created", "You can now sign in with your credentials.");
        navigate("/login");
      } else {
        await login({
          email: form.email.trim(),
          password: form.password,
        });
        toast.success("Welcome back", "Signed in to your HireFlow workspace.");
        navigate("/dashboard");
      }
    } catch (err) {
      setServerError(getErrorMessage(err, "Authentication failed. Please try again."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas lg:grid lg:grid-cols-12">
      {/* Left Editorial Navy Panel */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-navy p-10 text-white lg:col-span-5 lg:flex xl:p-14">
        <div className="relative z-10 flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-control bg-brand font-heading text-lg font-extrabold text-white shadow-sm">
            H
          </div>
          <span className="font-heading text-2xl font-extrabold tracking-tight">
            Hire<span className="text-brand-lavender">Flow</span>
          </span>
        </div>

        <div className="relative z-10 max-w-md space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-brand-lavender">
            <ShieldCheck className="h-3.5 w-3.5" />
            Recruitment Operations Platform
          </div>
          <h1 className="font-heading text-4xl font-extrabold leading-[1.15] tracking-tight">
            Structured hiring for modern talent teams.
          </h1>
          <p className="text-sm leading-relaxed text-slate-300">
            Manage open requisitions, evaluate candidate pipelines, coordinate
            interviews, and collaborate on hiring decisions from one calm,
            unified workspace.
          </p>

          <div className="grid gap-3 pt-2">
            {[
              {
                icon: BriefcaseBusiness,
                title: "End-to-end job lifecycle",
                desc: "Publish roles, track applicants, and manage hiring status.",
              },
              {
                icon: Users,
                title: "Clear candidate evaluation",
                desc: "Inspect resumes, skills, and structured pipeline stages.",
              },
              {
                icon: CalendarCheck,
                title: "Coordinated interviews",
                desc: "Schedule sessions and capture interviewer feedback cleanly.",
              },
            ].map(({ icon: Icon, title, desc }) => (
              <div
                key={title}
                className="flex items-start gap-3 rounded-card border border-white/10 bg-white/5 p-3.5"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand/30 text-brand-lavender">
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">{title}</p>
                  <p className="text-xs text-slate-300">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-2 text-xs text-slate-400">
          <CheckCircle2 className="h-4 w-4 text-brand-lavender" />
          Role-based access for HR teams and candidates
        </div>
      </div>

      {/* Right Auth Form Panel */}
      <div className="flex min-h-screen flex-col items-center justify-center px-4 py-10 sm:px-6 lg:col-span-7 lg:px-12">
        <div className="mb-8 flex items-center gap-2.5 lg:hidden">
          <div className="flex h-9 w-9 items-center justify-center rounded-control bg-navy font-heading text-base font-extrabold text-white">
            H
          </div>
          <span className="font-heading text-xl font-extrabold tracking-tight text-navy">
            Hire<span className="text-brand">Flow</span>
          </span>
        </div>

        <div className="w-full max-w-[440px] rounded-panel border border-line bg-surface p-7 shadow-card sm:p-9">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-brand">
              {isRegister ? "Get Started" : "Workspace Sign In"}
            </p>
            <h2 className="mt-1.5 font-heading text-2xl font-bold text-navy">
              {isRegister ? "Create your HireFlow account" : "Welcome back"}
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              {isRegister
                ? "Set up your candidate or HR workspace in seconds."
                : "Enter your credentials to access your dashboard."}
            </p>
          </div>

          {serverError && (
            <div className="mt-5 rounded-control border border-status-dangerBorder bg-status-dangerBg px-3.5 py-2.5 text-xs font-medium text-status-danger">
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
            {isRegister && (
              <InputField
                label="Full name"
                required
                placeholder="Smriti Mishra"
                value={form.name}
                error={errors.name}
                onChange={(e) => {
                  setForm({ ...form, name: e.target.value });
                  if (errors.name) setErrors({ ...errors, name: "" });
                }}
              />
            )}

            <InputField
              label="Work or personal email"
              type="email"
              required
              autoComplete="email"
              placeholder="you@company.com"
              value={form.email}
              error={errors.email}
              onChange={(e) => {
                setForm({ ...form, email: e.target.value });
                if (errors.email) setErrors({ ...errors, email: "" });
              }}
            />

            <PasswordField
              label="Password"
              required
              autoComplete={isRegister ? "new-password" : "current-password"}
              placeholder="Minimum 6 characters"
              value={form.password}
              error={errors.password}
              onChange={(e) => {
                setForm({ ...form, password: e.target.value });
                if (errors.password) setErrors({ ...errors, password: "" });
              }}
            />

            {isRegister && (
              <>
                <SelectField
                  label="Account role"
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value })}
                >
                  <option value="candidate">
                    Candidate — Browse & apply for roles
                  </option>
                  <option value="company_admin">
                    Company Admin — Manage workspace & hiring
                  </option>
                  <option value="hr">
                    HR Recruiter — Manage jobs & hiring
                  </option>
                </SelectField>
                {form.role !== "candidate" && (
                  <InputField
                    label="Company / Workspace name"
                    hint="Optional — creates an isolated organization workspace"
                    placeholder="Acme Talent Corp"
                    value={form.companyName}
                    onChange={(e) =>
                      setForm({ ...form, companyName: e.target.value })
                    }
                  />
                )}
              </>
            )}

            <Button
              type="submit"
              size="lg"
              loading={submitting}
              className="mt-2 w-full"
            >
              {isRegister ? "Create account" : "Sign in"}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-ink-muted">
            {isRegister ? "Already have an account?" : "New to HireFlow?"}{" "}
            <Link
              to={isRegister ? "/login" : "/register"}
              className="font-semibold text-brand hover:underline"
            >
              {isRegister ? "Sign in" : "Create an account"}
            </Link>
          </p>

          <p className="mt-2.5 text-center text-xs text-ink-muted">
            Looking for open roles without signing in?{" "}
            <Link
              to="/careers"
              className="font-semibold text-navy hover:text-brand hover:underline"
            >
              Explore Public Career Portal
            </Link>
          </p>

          <div className="mt-6 flex items-center justify-center gap-2 border-t border-line pt-4 text-xs text-ink-subtle">
            <ShieldCheck className="h-3.5 w-3.5 text-status-success" />
            Encrypted JWT session · Role-verified routes
          </div>
        </div>
      </div>
    </div>
  );
}
