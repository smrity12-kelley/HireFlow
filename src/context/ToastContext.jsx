import React, { createContext, useCallback, useContext, useState } from "react";
import { AlertCircle, CheckCircle2, Info, AlertTriangle, X } from "lucide-react";

const ToastContext = createContext(null);

const STYLES = {
  success: {
    wrap: "border-status-successBorder bg-white text-ink",
    iconWrap: "bg-status-successBg text-status-success",
    Icon: CheckCircle2,
  },
  error: {
    wrap: "border-status-dangerBorder bg-white text-ink",
    iconWrap: "bg-status-dangerBg text-status-danger",
    Icon: AlertCircle,
  },
  warning: {
    wrap: "border-status-warningBorder bg-white text-ink",
    iconWrap: "bg-status-warningBg text-status-warning",
    Icon: AlertTriangle,
  },
  info: {
    wrap: "border-line bg-white text-ink",
    iconWrap: "bg-brand-soft text-brand",
    Icon: Info,
  },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const push = useCallback(
    (type, title, description = "") => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, type, title, description }]);
      setTimeout(() => dismiss(id), 4200);
    },
    [dismiss]
  );

  const toast = {
    success: (title, desc) => push("success", title, desc),
    error: (title, desc) => push("error", title, desc),
    warning: (title, desc) => push("warning", title, desc),
    info: (title, desc) => push("info", title, desc),
  };

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0"
      >
        {toasts.map((t) => {
          const cfg = STYLES[t.type] || STYLES.info;
          const Icon = cfg.Icon;
          return (
            <div
              key={t.id}
              className={`pointer-events-auto flex items-start gap-3 rounded-card border p-3.5 shadow-elevated transition-all ${cfg.wrap}`}
            >
              <div
                className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${cfg.iconWrap}`}
              >
                <Icon className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-ink">{t.title}</p>
                {t.description && (
                  <p className="mt-0.5 text-xs text-ink-muted">{t.description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismiss(t.id)}
                className="rounded-md p-1 text-ink-subtle transition-colors hover:bg-canvas hover:text-ink"
                aria-label="Dismiss notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside ToastProvider");
  return ctx;
}
