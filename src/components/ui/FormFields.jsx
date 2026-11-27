import React, { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

const baseInputClass =
  "w-full rounded-control border border-line bg-white px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-subtle transition-colors focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15 disabled:bg-canvas disabled:text-ink-muted";

export function FieldWrapper({ label, required, error, hint, children }) {
  return (
    <label className="block space-y-1.5">
      {label && (
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-ink">
            {label}
            {required && <span className="ml-0.5 text-status-danger">*</span>}
          </span>
          {hint && <span className="text-[11px] text-ink-subtle">{hint}</span>}
        </div>
      )}
      {children}
      {error && (
        <p className="text-xs font-medium text-status-danger">{error}</p>
      )}
    </label>
  );
}

export function InputField({
  label,
  required,
  error,
  hint,
  icon: Icon,
  className = "",
  ...props
}) {
  return (
    <FieldWrapper label={label} required={required} error={error} hint={hint}>
      <div className="relative">
        {Icon && (
          <Icon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
        )}
        <input
          required={required}
          className={`${baseInputClass} ${Icon ? "pl-9" : ""} ${
            error ? "border-status-danger focus:border-status-danger focus:ring-status-danger/15" : ""
          } ${className}`}
          {...props}
        />
      </div>
    </FieldWrapper>
  );
}

export function PasswordField({
  label = "Password",
  required,
  error,
  hint,
  className = "",
  ...props
}) {
  const [visible, setVisible] = useState(false);

  return (
    <FieldWrapper label={label} required={required} error={error} hint={hint}>
      <div className="relative">
        <input
          required={required}
          type={visible ? "text" : "password"}
          className={`${baseInputClass} pr-10 ${
            error ? "border-status-danger focus:border-status-danger focus:ring-status-danger/15" : ""
          } ${className}`}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-ink-muted transition-colors hover:bg-canvas hover:text-ink"
          aria-label={visible ? "Hide password" : "Show password"}
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    </FieldWrapper>
  );
}

export function SelectField({
  label,
  required,
  error,
  hint,
  children,
  className = "",
  ...props
}) {
  return (
    <FieldWrapper label={label} required={required} error={error} hint={hint}>
      <select
        required={required}
        className={`${baseInputClass} ${
          error ? "border-status-danger focus:border-status-danger focus:ring-status-danger/15" : ""
        } ${className}`}
        {...props}
      >
        {children}
      </select>
    </FieldWrapper>
  );
}

export function TextareaField({
  label,
  required,
  error,
  hint,
  rows = 4,
  className = "",
  ...props
}) {
  return (
    <FieldWrapper label={label} required={required} error={error} hint={hint}>
      <textarea
        required={required}
        rows={rows}
        className={`${baseInputClass} resize-y ${
          error ? "border-status-danger focus:border-status-danger focus:ring-status-danger/15" : ""
        } ${className}`}
        {...props}
      />
    </FieldWrapper>
  );
}
