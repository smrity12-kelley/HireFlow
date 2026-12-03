import React, { useCallback, useEffect, useState } from "react";
import {
  BookmarkCheck,
  HelpCircle,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
} from "lucide-react";
import { AppShell, PageHeader } from "../components/layout/AppShell";
import { Button } from "../components/ui/Button";
import { Card, CardHeader } from "../components/ui/Card";
import { SkillTag } from "../components/ui/Badge";
import { EmptyState } from "../components/ui/DataDisplay";
import { InputField, SelectField } from "../components/ui/FormFields";
import { useToast } from "../context/ToastContext";
import { api, getErrorMessage } from "../lib/api";

const ROUNDS = [
  "Screening",
  "Technical Round 1",
  "System Design & Architecture",
  "Problem Solving",
  "HR & Culture Fit",
];

function EditableQuestionSection({ title, items, onChange }) {
  const [newItem, setNewItem] = useState("");

  const add = () => {
    if (!newItem.trim()) return;
    onChange([...items, newItem.trim()]);
    setNewItem("");
  };

  return (
    <div className="space-y-2.5 rounded-control border border-line bg-canvas/40 p-4">
      <div className="flex items-center justify-between">
        <h3 className="font-heading text-sm font-bold text-navy">{title}</h3>
        <span className="text-xs text-ink-muted tabular-nums">
          {items.length} items
        </span>
      </div>

      <div className="space-y-2">
        {items.map((q, idx) => (
          <div key={idx} className="flex items-start gap-2">
            <textarea
              rows={2}
              value={q}
              onChange={(e) => {
                const next = [...items];
                next[idx] = e.target.value;
                onChange(next);
              }}
              className="flex-1 rounded-lg border border-line bg-white px-3 py-2 text-xs text-ink focus:border-brand focus:outline-none"
            />
            <button
              type="button"
              onClick={() => onChange(items.filter((_, i) => i !== idx))}
              className="mt-1 rounded-lg p-1.5 text-ink-subtle hover:bg-status-dangerBg hover:text-status-danger"
              aria-label="Remove question"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>

      <div className="flex gap-2 pt-1">
        <input
          type="text"
          value={newItem}
          onChange={(e) => setNewItem(e.target.value)}
          placeholder={`Add custom item to ${title}...`}
          className="h-8 flex-1 rounded-lg border border-line bg-white px-3 text-xs text-ink placeholder:text-ink-subtle focus:border-brand focus:outline-none"
        />
        <Button size="sm" variant="secondary" onClick={add}>
          <Plus className="h-3.5 w-3.5" />
          Add
        </Button>
      </div>
    </div>
  );
}

export function QuestionGeneratorPage() {
  const toast = useToast();

  const [jobs, setJobs] = useState([]);
  const [kits, setKits] = useState([]);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);

  const [kitId, setKitId] = useState("");
  const [config, setConfig] = useState({
    title: "",
    job: "",
    role: "",
    experienceLevel: "Mid-Level (2–5 years)",
    skills: "",
    round: "Technical Round 1",
  });

  const [questions, setQuestions] = useState({
    technicalQuestions: [],
    hrQuestions: [],
    scenarioQuestions: [],
    problemSolvingQuestions: [],
    evaluationCriteria: [],
  });

  const loadInitial = useCallback(async () => {
    try {
      const [jobsRes, kitsRes] = await Promise.all([
        api.get("/jobs", { params: { status: "all" } }),
        api.get("/ai/question-kits"),
      ]);
      setJobs(Array.isArray(jobsRes.data) ? jobsRes.data : []);
      setKits(Array.isArray(kitsRes.data) ? kitsRes.data : []);
    } catch {
      // Ignore initial non-fatal
    }
  }, []);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  const handleSelectJob = (jobId) => {
    const j = jobs.find((x) => x._id === jobId);
    if (!j) {
      setConfig((c) => ({ ...c, job: "" }));
      return;
    }
    setConfig((c) => ({
      ...c,
      job: j._id,
      role: j.title,
      title: `${j.title} — ${c.round}`,
      experienceLevel: j.experience || c.experienceLevel,
      skills: Array.isArray(j.skills) ? j.skills.join(", ") : "",
    }));
  };

  const handleGenerate = async (e) => {
    e?.preventDefault();
    if (!config.role.trim()) {
      toast.warning("Role required", "Enter a job role or select a job.");
      return;
    }
    setGenerating(true);
    try {
      const { data } = await api.post("/ai/generate-questions", {
        role: config.role,
        experienceLevel: config.experienceLevel,
        skills: config.skills,
        round: config.round,
      });
      setQuestions(data);
      if (!config.title) {
        setConfig((c) => ({ ...c, title: `${c.role} — ${c.round}` }));
      }
      toast.success(
        "Interview kit generated",
        "You can edit any question and save the kit to your library."
      );
    } catch (err) {
      toast.error("Generation failed", getErrorMessage(err));
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveKit = async () => {
    if (!config.role.trim()) {
      toast.warning("Role required", "Specify the job role before saving.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: config.title.trim() || `${config.role} — ${config.round}`,
        role: config.role.trim(),
        experienceLevel: config.experienceLevel,
        round: config.round,
        job: config.job || undefined,
        skills: config.skills
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        ...questions,
      };
      if (kitId) {
        await api.put(`/ai/question-kits/${kitId}`, payload);
        toast.success("Kit updated", "Changes saved to Question Bank.");
      } else {
        const { data } = await api.post("/ai/question-kits", payload);
        setKitId(data._id);
        toast.success("Kit saved", "Question kit added to your library.");
      }
      loadInitial();
    } catch (err) {
      toast.error("Save failed", getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const loadKitIntoEditor = (k) => {
    setKitId(k._id);
    setConfig({
      title: k.title || "",
      job: k.job?._id || k.job || "",
      role: k.role || "",
      experienceLevel: k.experienceLevel || "",
      skills: Array.isArray(k.skills) ? k.skills.join(", ") : "",
      round: k.round || "Technical Round 1",
    });
    setQuestions({
      technicalQuestions: k.technicalQuestions || [],
      hrQuestions: k.hrQuestions || [],
      scenarioQuestions: k.scenarioQuestions || [],
      problemSolvingQuestions: k.problemSolvingQuestions || [],
      evaluationCriteria: k.evaluationCriteria || [],
    });
  };

  const deleteKit = async (id) => {
    try {
      await api.delete(`/ai/question-kits/${id}`);
      if (kitId === id) setKitId("");
      toast.success("Kit deleted");
      loadInitial();
    } catch (err) {
      toast.error("Delete failed", getErrorMessage(err));
    }
  };

  const hasQuestions =
    questions.technicalQuestions.length > 0 ||
    questions.hrQuestions.length > 0 ||
    questions.scenarioQuestions.length > 0 ||
    questions.problemSolvingQuestions.length > 0;

  return (
    <AppShell>
      <PageHeader
        kicker="AI Intelligence"
        title="Interview Question Generator"
        description="Generate role-specific technical, HR, scenario, and problem-solving questions with evaluation criteria—then edit and save kits."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Config & Saved Kits */}
        <div className="space-y-5 lg:col-span-4">
          <Card padding="p-5">
            <CardHeader
              title="Role & Round Parameters"
              subtitle="Prefill from a job posting or enter manually."
            />
            <form onSubmit={handleGenerate} className="space-y-3.5">
              <SelectField
                label="Link to existing job (optional)"
                value={config.job}
                onChange={(e) => handleSelectJob(e.target.value)}
              >
                <option value="">Custom role...</option>
                {jobs.map((j) => (
                  <option key={j._id} value={j._id}>
                    {j.title}
                  </option>
                ))}
              </SelectField>

              <InputField
                label="Job role"
                required
                placeholder="Backend Node.js Engineer"
                value={config.role}
                onChange={(e) => setConfig({ ...config, role: e.target.value })}
              />

              <InputField
                label="Experience level"
                placeholder="3–5 years"
                value={config.experienceLevel}
                onChange={(e) =>
                  setConfig({ ...config, experienceLevel: e.target.value })
                }
              />

              <InputField
                label="Required skills"
                hint="Comma separated"
                placeholder="Node.js, Express, MongoDB, Redis"
                value={config.skills}
                onChange={(e) =>
                  setConfig({ ...config, skills: e.target.value })
                }
              />

              <SelectField
                label="Interview round"
                value={config.round}
                onChange={(e) =>
                  setConfig({ ...config, round: e.target.value })
                }
              >
                {ROUNDS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </SelectField>

              <Button type="submit" loading={generating} className="w-full">
                <Sparkles className="h-4 w-4" />
                {hasQuestions ? "Regenerate Questions" : "Generate Questions"}
              </Button>
            </form>
          </Card>

          <Card padding="p-5">
            <CardHeader
              title="Saved Question Kits"
              subtitle={`${kits.length} saved in MongoDB`}
            />
            {kits.length === 0 ? (
              <p className="text-xs text-ink-muted">
                No saved kits yet. Generate questions and click Save Kit.
              </p>
            ) : (
              <div className="space-y-2.5">
                {kits.map((k) => (
                  <div
                    key={k._id}
                    className={`rounded-control border p-3 transition-colors ${
                      kitId === k._id
                        ? "border-brand bg-brand-soft/40"
                        : "border-line bg-canvas/50"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => loadKitIntoEditor(k)}
                        className="text-left"
                      >
                        <p className="text-xs font-bold text-navy hover:text-brand">
                          {k.title}
                        </p>
                        <p className="text-[11px] text-ink-muted">
                          {k.round} · {k.experienceLevel || "Flexible"}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteKit(k._id)}
                        className="rounded p-1 text-ink-subtle hover:text-status-danger"
                        aria-label="Delete kit"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    {k.skills?.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {k.skills.slice(0, 3).map((s) => (
                          <SkillTag key={s}>{s}</SkillTag>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Right Question Editor */}
        <div className="lg:col-span-8">
          {!hasQuestions ? (
            <EmptyState
              icon={HelpCircle}
              title="No questions generated yet"
              description="Choose a role, skills, and interview round on the left to build a structured interview kit."
            />
          ) : (
            <Card padding="p-6" className="space-y-5">
              <div className="flex flex-col justify-between gap-3 border-b border-line-subtle pb-4 sm:flex-row sm:items-end">
                <div className="flex-1">
                  <InputField
                    label="Question kit title"
                    value={config.title}
                    onChange={(e) =>
                      setConfig({ ...config, title: e.target.value })
                    }
                  />
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    onClick={handleGenerate}
                    loading={generating}
                  >
                    <RefreshCw className="h-4 w-4" />
                    Regenerate
                  </Button>
                  <Button onClick={handleSaveKit} loading={saving}>
                    <BookmarkCheck className="h-4 w-4" />
                    {kitId ? "Update Kit" : "Save Kit"}
                  </Button>
                </div>
              </div>

              <EditableQuestionSection
                title="Technical Questions"
                items={questions.technicalQuestions}
                onChange={(next) =>
                  setQuestions((q) => ({ ...q, technicalQuestions: next }))
                }
              />
              <EditableQuestionSection
                title="Scenario-Based Questions"
                items={questions.scenarioQuestions}
                onChange={(next) =>
                  setQuestions((q) => ({ ...q, scenarioQuestions: next }))
                }
              />
              <EditableQuestionSection
                title="Problem-Solving Questions"
                items={questions.problemSolvingQuestions}
                onChange={(next) =>
                  setQuestions((q) => ({ ...q, problemSolvingQuestions: next }))
                }
              />
              <EditableQuestionSection
                title="HR & Behavioral Questions"
                items={questions.hrQuestions}
                onChange={(next) =>
                  setQuestions((q) => ({ ...q, hrQuestions: next }))
                }
              />
              <EditableQuestionSection
                title="Suggested Evaluation Criteria"
                items={questions.evaluationCriteria}
                onChange={(next) =>
                  setQuestions((q) => ({ ...q, evaluationCriteria: next }))
                }
              />
            </Card>
          )}
        </div>
      </div>
    </AppShell>
  );
}
