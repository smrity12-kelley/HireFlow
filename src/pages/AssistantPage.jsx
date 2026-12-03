import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  Bot,
  Loader2,
  Send,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react";
import { AppShell, PageHeader } from "../components/layout/AppShell";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { api, getErrorMessage } from "../lib/api";

const EXAMPLE_PROMPTS = [
  "Show candidates with React.js experience",
  "Find candidates matching a particular job",
  "How many interviews are scheduled this week?",
  "Show all shortlisted candidates",
  "Summarize recent recruitment activities",
  "Which jobs have the most applications?",
];

export function AssistantPage() {
  const [messages, setMessages] = useState([
    {
      id: "welcome",
      role: "assistant",
      answer:
        "Hello! I am your HireFlow Recruitment Assistant. Ask me about candidates, skills, job matches, upcoming interviews, shortlisted talent, or recent pipeline activity—all answers are queried securely from your live MongoDB workspace.",
      highlights: [],
      records: [],
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const ask = async (questionText) => {
    const q = (questionText ?? input).trim();
    if (!q || loading) return;

    setError("");
    if (questionText === undefined) setInput("");

    const userMsg = { id: `u-${Date.now()}`, role: "user", text: q };
    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);

    try {
      const { data } = await api.post("/ai/assistant", { question: q });
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          answer: data.answer,
          highlights: data.highlights || [],
          records: data.records || [],
        },
      ]);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to process recruitment query."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppShell>
      <PageHeader
        kicker="AI Intelligence"
        title="AI Recruitment Assistant"
        description="Ask natural-language questions backed by validated, permission-checked MongoDB queries."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Suggested Prompts */}
        <aside className="space-y-4 lg:col-span-4">
          <Card padding="p-5">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-brand">
              <Sparkles className="h-3.5 w-3.5" />
              Example Questions
            </div>
            <p className="mt-1 text-xs text-ink-muted">
              Click any prompt to query your live recruitment database.
            </p>
            <div className="mt-4 space-y-2">
              {EXAMPLE_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={loading}
                  onClick={() => ask(prompt)}
                  className="flex w-full items-center justify-between gap-2 rounded-control border border-line bg-canvas/60 px-3 py-2.5 text-left text-xs font-medium text-ink transition-colors hover:border-brand/40 hover:bg-brand-soft/40 disabled:opacity-60"
                >
                  <span>{prompt}</span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-brand" />
                </button>
              ))}
            </div>
          </Card>

          <Card padding="p-4">
            <div className="flex items-start gap-2.5 text-xs text-ink-muted">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-status-success" />
              <span>
                Queries run exclusively through validated backend functions
                scoped to your HR/Admin permissions.
              </span>
            </div>
          </Card>
        </aside>

        {/* Chat Thread */}
        <Card className="flex h-[640px] flex-col lg:col-span-8" padding="p-0 overflow-hidden">
          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            {messages.map((m) =>
              m.role === "user" ? (
                <div key={m.id} className="flex justify-end gap-2.5">
                  <div className="max-w-[80%] rounded-panel bg-navy px-4 py-2.5 text-sm text-white">
                    {m.text}
                  </div>
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand">
                    <User className="h-4 w-4" />
                  </div>
                </div>
              ) : (
                <div key={m.id} className="flex items-start gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand text-white">
                    <Bot className="h-4 w-4" />
                  </div>
                  <div className="max-w-[88%] flex-1 space-y-3 rounded-panel border border-line bg-canvas/60 p-4">
                    <p className="text-sm leading-relaxed text-ink">
                      {m.answer}
                    </p>

                    {m.highlights?.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {m.highlights.map((h) => (
                          <div
                            key={h.label}
                            className="rounded-lg border border-line bg-white px-3 py-1.5 text-xs"
                          >
                            <span className="text-ink-muted">{h.label}: </span>
                            <strong className="text-navy tabular-nums">
                              {h.value}
                            </strong>
                          </div>
                        ))}
                      </div>
                    )}

                    {m.records?.length > 0 && (
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {m.records.map((rec) => (
                          <Link
                            key={rec.id}
                            to={rec.link || "/dashboard"}
                            className="flex items-center justify-between gap-2 rounded-control border border-line bg-white p-2.5 transition-colors hover:border-brand/40"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-xs font-bold text-navy">
                                {rec.title}
                              </p>
                              <p className="truncate text-[11px] text-ink-muted">
                                {rec.subtitle}
                              </p>
                            </div>
                            {rec.badge && (
                              <span className="shrink-0 rounded-full bg-brand-soft px-2 py-0.5 text-[10px] font-semibold text-brand">
                                {rec.badge}
                              </span>
                            )}
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )
            )}

            {loading && (
              <div className="flex items-center gap-2.5 text-xs text-ink-muted">
                <Loader2 className="h-4 w-4 animate-spin text-brand" />
                Querying live recruitment database...
              </div>
            )}

            {error && (
              <div className="rounded-control border border-status-dangerBorder bg-status-dangerBg px-3.5 py-2 text-xs text-status-danger">
                {error}
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              ask();
            }}
            className="flex items-center gap-2.5 border-t border-line bg-surface p-3.5"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about candidates, skills, interviews, or pipeline metrics..."
              className="h-10 flex-1 rounded-control border border-line bg-canvas/60 px-3.5 text-sm text-ink placeholder:text-ink-subtle focus:border-brand focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand/15"
            />
            <Button type="submit" loading={loading} disabled={!input.trim()}>
              <Send className="h-4 w-4" />
              Ask
            </Button>
          </form>
        </Card>
      </div>
    </AppShell>
  );
}
