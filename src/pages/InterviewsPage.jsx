import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  BellRing,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  ExternalLink,
  LayoutGrid,
  Plus,
  Trash2,
  User,
  Video,
  XCircle,
} from "lucide-react";
import { AppShell, PageHeader } from "../components/layout/AppShell";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { StatusBadge } from "../components/ui/Badge";
import { ConfirmDialog, Modal } from "../components/ui/Modal";
import {
  CardGridSkeleton,
  EmptyState,
  ErrorState,
  FilterBar,
  FilterSelect,
} from "../components/ui/DataDisplay";
import {
  InputField,
  SelectField,
  TextareaField,
} from "../components/ui/FormFields";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api, getErrorMessage, getInitials } from "../lib/api";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function toDateStr(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(d.getDate()).padStart(2, "0")}`;
}

export function InterviewsPage() {
  const { isStaff } = useAuth();
  const toast = useToast();
  const [searchParams] = useSearchParams();

  const [interviews, setInterviews] = useState([]);
  const [eligibleApps, setEligibleApps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [viewMode, setViewMode] = useState("cards");
  const [calScale, setCalScale] = useState("month"); // day | week | month
  const [calDate, setCalDate] = useState(() => new Date());

  const [search, setSearch] = useState("");
  const [resultFilter, setResultFilter] = useState("");

  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [scheduling, setScheduling] = useState(false);
  const [scheduleForm, setScheduleForm] = useState({
    application: searchParams.get("applicationId") || "",
    date: "",
    time: "",
    mode: "Online",
    meetingLink: "",
    interviewerName: "",
    interviewerEmail: "",
    notes: "",
  });

  const [selectedIv, setSelectedIv] = useState(null);
  const [editForm, setEditForm] = useState({
    date: "",
    time: "",
    mode: "Online",
    meetingLink: "",
    interviewerName: "",
    interviewerEmail: "",
    notes: "",
    feedback: "",
    result: "Pending",
    evaluation: {
      technicalKnowledge: 4,
      communication: 4,
      problemSolving: 4,
      roleSuitability: 4,
      relevantExperience: 4,
      strengths: "",
      improvements: "",
      recommendation: "Hire",
    },
  });
  const [savingIv, setSavingIv] = useState(false);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    const appId = searchParams.get("applicationId");
    if (appId && isStaff) {
      setScheduleForm((prev) => ({ ...prev, application: appId }));
      setScheduleOpen(true);
    }
  }, [searchParams, isStaff]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const ivPromise = api.get(isStaff ? "/interviews" : "/interviews/my");
      const appsPromise = isStaff
        ? api.get("/applications")
        : Promise.resolve({ data: [] });
      const [ivRes, appRes] = await Promise.all([ivPromise, appsPromise]);
      setInterviews(Array.isArray(ivRes.data) ? ivRes.data : []);
      if (isStaff) {
        const allApps = Array.isArray(appRes.data) ? appRes.data : [];
        setEligibleApps(
          allApps.filter((a) => !["Rejected", "Hired"].includes(a.status))
        );
      }
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load interviews."));
    } finally {
      setLoading(false);
    }
  }, [isStaff]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return interviews.filter((iv) => {
      if (resultFilter && (iv.result || "Pending") !== resultFilter) {
        return false;
      }
      if (q) {
        const hay = [
          iv.application?.candidate?.name,
          iv.application?.job?.title,
          iv.interviewerName,
          iv.mode,
          iv.date,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [interviews, search, resultFilter]);

  const upcomingReminders = useMemo(() => {
    const today = toDateStr(new Date());
    const twoDaysOut = new Date();
    twoDaysOut.setDate(twoDaysOut.getDate() + 2);
    const maxStr = toDateStr(twoDaysOut);
    return interviews.filter(
      (iv) =>
        (iv.result || "Pending") === "Pending" &&
        iv.date >= today &&
        iv.date <= maxStr
    );
  }, [interviews]);

  const handleSchedule = async (e) => {
    e.preventDefault();
    if (!scheduleForm.application || !scheduleForm.date || !scheduleForm.time) {
      toast.warning("Missing details", "Select a candidate, date, and time.");
      return;
    }
    setScheduling(true);
    try {
      await api.post("/interviews", scheduleForm);
      toast.success("Interview scheduled", "Candidate pipeline updated.");
      setScheduleForm({
        application: "",
        date: "",
        time: "",
        mode: "Online",
        meetingLink: "",
        interviewerName: "",
        interviewerEmail: "",
        notes: "",
      });
      setScheduleOpen(false);
      loadData();
    } catch (err) {
      toast.error("Scheduling conflict or error", getErrorMessage(err));
    } finally {
      setScheduling(false);
    }
  };

  const openDetailModal = (iv) => {
    setSelectedIv(iv);
    setEditForm({
      date: iv.date || "",
      time: iv.time || "",
      mode: iv.mode || "Online",
      meetingLink: iv.meetingLink || "",
      interviewerName: iv.interviewerName || "",
      interviewerEmail: iv.interviewerEmail || "",
      notes: iv.notes || "",
      feedback: iv.feedback || "",
      result: iv.result || "Pending",
      evaluation: {
        technicalKnowledge: iv.evaluation?.technicalKnowledge || 4,
        communication: iv.evaluation?.communication || 4,
        problemSolving: iv.evaluation?.problemSolving || 4,
        roleSuitability: iv.evaluation?.roleSuitability || 4,
        relevantExperience: iv.evaluation?.relevantExperience || 4,
        strengths: iv.evaluation?.strengths || "",
        improvements: iv.evaluation?.improvements || "",
        recommendation: iv.evaluation?.recommendation || "Hire",
      },
    });
  };

  const handleSaveInterview = async (overrideResult) => {
    if (!selectedIv) return;
    setSavingIv(true);
    const payload = {
      ...editForm,
      result: overrideResult ?? editForm.result,
    };
    try {
      await api.put(`/interviews/${selectedIv._id}`, payload);
      toast.success("Interview updated", "Outcome and details saved.");
      setSelectedIv(null);
      loadData();
    } catch (err) {
      toast.error("Update failed", getErrorMessage(err));
    } finally {
      setSavingIv(false);
    }
  };

  const handleCancelInterview = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await api.delete(`/interviews/${cancelTarget._id}`);
      toast.success("Interview cancelled", "The session has been removed.");
      setCancelTarget(null);
      setSelectedIv(null);
      loadData();
    } catch (err) {
      toast.error("Cancellation failed", getErrorMessage(err));
    } finally {
      setCancelling(false);
    }
  };

  // Calendar navigation helpers
  const stepCalendar = (dir) => {
    setCalDate((prev) => {
      const next = new Date(prev);
      if (calScale === "day") next.setDate(next.getDate() + dir);
      else if (calScale === "week") next.setDate(next.getDate() + dir * 7);
      else next.setMonth(next.getMonth() + dir);
      return next;
    });
  };

  const calendarDays = useMemo(() => {
    const year = calDate.getFullYear();
    const month = calDate.getMonth();
    const firstDayIdx = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells = [];

    for (let i = 0; i < firstDayIdx; i++) {
      cells.push({ empty: true, key: `empty-${i}` });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(
        d
      ).padStart(2, "0")}`;
      cells.push({
        day: d,
        dateStr,
        interviews: filtered.filter((iv) => iv.date === dateStr),
        key: dateStr,
      });
    }
    return cells;
  }, [calDate, filtered]);

  const weekDays = useMemo(() => {
    const start = new Date(calDate);
    start.setDate(start.getDate() - start.getDay());
    return Array.from({ length: 7 }).map((_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      const dateStr = toDateStr(d);
      return {
        label: d.toLocaleDateString("en-US", { weekday: "short", day: "numeric" }),
        dateStr,
        interviews: filtered.filter((iv) => iv.date === dateStr),
      };
    });
  }, [calDate, filtered]);

  const selectedDayStr = toDateStr(calDate);
  const dayInterviews = useMemo(
    () => filtered.filter((iv) => iv.date === selectedDayStr),
    [filtered, selectedDayStr]
  );

  const calHeaderTitle =
    calScale === "day"
      ? calDate.toLocaleDateString("en-US", {
          weekday: "long",
          month: "long",
          day: "numeric",
          year: "numeric",
        })
      : calScale === "week"
      ? `Week of ${weekDays[0]?.dateStr}`
      : calDate.toLocaleString("en-US", { month: "long", year: "numeric" });

  return (
    <AppShell>
      <PageHeader
        kicker="Interview Center"
        title="Interviews & Calendar"
        description={
          isStaff
            ? "Schedule candidate sessions, assign interviewers, and record outcomes across Day, Week, and Month views."
            : "View your upcoming interviews, meeting links, and interviewer feedback."
        }
        action={
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex rounded-control border border-line bg-white p-1">
              <button
                type="button"
                onClick={() => setViewMode("cards")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  viewMode === "cards"
                    ? "bg-navy text-white"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                List
              </button>
              <button
                type="button"
                onClick={() => setViewMode("calendar")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  viewMode === "calendar"
                    ? "bg-navy text-white"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                <CalendarDays className="h-3.5 w-3.5" />
                Calendar
              </button>
            </div>
            {isStaff && (
              <Button onClick={() => setScheduleOpen(true)}>
                <Plus className="h-4 w-4" />
                Schedule Interview
              </Button>
            )}
          </div>
        }
      />

      <div className="space-y-5">
        {upcomingReminders.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-indigo-200 bg-brand-soft px-4 py-3 text-sm">
            <div className="flex items-center gap-2.5">
              <BellRing className="h-4 w-4 text-brand" />
              <span className="font-semibold text-navy">
                Upcoming reminder:
              </span>
              <span className="text-ink-muted">
                {upcomingReminders.length} pending interview
                {upcomingReminders.length === 1 ? "" : "s"} in the next 48 hours
                (next: {upcomingReminders[0].date} at{" "}
                {upcomingReminders[0].time}).
              </span>
            </div>
          </div>
        )}

        <FilterBar
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search by candidate, position, interviewer, or mode..."
          hasActiveFilters={Boolean(search || resultFilter)}
          onReset={() => {
            setSearch("");
            setResultFilter("");
          }}
        >
          <FilterSelect value={resultFilter} onChange={setResultFilter}>
            <option value="">All outcomes</option>
            <option value="Pending">Pending</option>
            <option value="Selected">Selected</option>
            <option value="Rejected">Rejected</option>
          </FilterSelect>
        </FilterBar>

        {error ? (
          <ErrorState description={error} onRetry={loadData} />
        ) : loading ? (
          <CardGridSkeleton count={4} />
        ) : viewMode === "calendar" ? (
          <Card padding="p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-heading text-lg font-bold text-navy">
                {calHeaderTitle}
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-lg border border-line bg-canvas p-0.5 text-xs font-semibold">
                  {["day", "week", "month"].map((scale) => (
                    <button
                      key={scale}
                      type="button"
                      onClick={() => setCalScale(scale)}
                      className={`rounded-md px-2.5 py-1 capitalize transition-colors ${
                        calScale === scale
                          ? "bg-white text-navy shadow-sm"
                          : "text-ink-muted hover:text-ink"
                      }`}
                    >
                      {scale}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => stepCalendar(-1)}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setCalDate(new Date())}
                  >
                    Today
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => stepCalendar(1)}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>

            {calScale === "day" ? (
              dayInterviews.length === 0 ? (
                <EmptyState
                  icon={CalendarDays}
                  title="No interviews on this day"
                  description={`Nothing scheduled for ${selectedDayStr}.`}
                />
              ) : (
                <div className="space-y-3">
                  {dayInterviews.map((iv) => (
                    <div
                      key={iv._id}
                      onClick={() => openDetailModal(iv)}
                      className="flex cursor-pointer flex-wrap items-center justify-between gap-3 rounded-control border border-line bg-canvas/50 p-4 hover:border-brand/40"
                    >
                      <div>
                        <p className="font-heading text-sm font-bold text-navy">
                          {iv.time} — {iv.application?.job?.title || "Position"}
                        </p>
                        <p className="text-xs text-ink-muted">
                          {iv.application?.candidate?.name || "Candidate"} ·{" "}
                          {iv.mode}
                          {iv.interviewerName
                            ? ` · Interviewer: ${iv.interviewerName}`
                            : ""}
                        </p>
                      </div>
                      <StatusBadge status={iv.result || "Pending"} />
                    </div>
                  ))}
                </div>
              )
            ) : calScale === "week" ? (
              <div className="overflow-x-auto">
                <div className="grid min-w-[680px] grid-cols-7 gap-2">
                  {weekDays.map((wd) => (
                    <div
                      key={wd.dateStr}
                      className="min-h-[200px] rounded-control border border-line bg-canvas/30 p-2"
                    >
                      <div className="border-b border-line-subtle pb-1.5 text-center text-xs font-bold text-navy">
                        {wd.label}
                      </div>
                      <div className="mt-2 space-y-1.5">
                        {wd.interviews.map((iv) => (
                          <button
                            key={iv._id}
                            type="button"
                            onClick={() => openDetailModal(iv)}
                            className="block w-full rounded bg-brand-soft p-2 text-left text-[11px] font-semibold text-brand hover:bg-indigo-100"
                          >
                            <p className="tabular-nums">{iv.time}</p>
                            <p className="truncate">
                              {isStaff
                                ? iv.application?.candidate?.name
                                : iv.application?.job?.title}
                            </p>
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <div className="min-w-[680px]">
                  <div className="grid grid-cols-7 border-b border-line pb-2 text-center text-xs font-semibold uppercase tracking-wider text-ink-muted">
                    {WEEKDAYS.map((w) => (
                      <div key={w}>{w}</div>
                    ))}
                  </div>
                  <div className="mt-2 grid grid-cols-7 gap-1.5">
                    {calendarDays.map((cell) =>
                      cell.empty ? (
                        <div
                          key={cell.key}
                          className="min-h-[96px] rounded-lg bg-canvas/40"
                        />
                      ) : (
                        <div
                          key={cell.key}
                          className="min-h-[96px] rounded-lg border border-line bg-white p-2"
                        >
                          <div className="text-right text-xs font-semibold text-ink-muted tabular-nums">
                            {cell.day}
                          </div>
                          <div className="mt-1 space-y-1">
                            {cell.interviews.map((iv) => (
                              <button
                                key={iv._id}
                                type="button"
                                onClick={() => openDetailModal(iv)}
                                className="block w-full truncate rounded bg-brand-soft px-1.5 py-1 text-left text-[11px] font-semibold text-brand hover:bg-indigo-100"
                              >
                                {iv.time} ·{" "}
                                {isStaff
                                  ? iv.application?.candidate?.name || "Candidate"
                                  : iv.application?.job?.title || "Interview"}
                              </button>
                            ))}
                          </div>
                        </div>
                      )
                    )}
                  </div>
                </div>
              </div>
            )}
          </Card>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={CalendarDays}
            title="No interviews scheduled"
            description={
              isStaff
                ? "Schedule an interview with any active candidate to populate your calendar."
                : "Your scheduled interviews and meeting details will appear here."
            }
            action={
              isStaff && (
                <Button onClick={() => setScheduleOpen(true)}>
                  <Plus className="h-4 w-4" />
                  Schedule Interview
                </Button>
              )
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {filtered.map((iv) => (
              <Card key={iv._id} className="flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-brand">
                        Interview Session
                      </p>
                      <h2 className="mt-1 font-heading text-lg font-bold text-navy">
                        {iv.application?.job?.title || "Position"}
                      </h2>
                    </div>
                    <StatusBadge status={iv.result || "Pending"} />
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2 rounded-control border border-line bg-canvas/70 p-3">
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-subtle">
                        Date
                      </p>
                      <p className="mt-0.5 flex items-center gap-1 text-xs font-semibold text-ink tabular-nums">
                        <CalendarDays className="h-3.5 w-3.5 text-brand" />
                        {iv.date}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-subtle">
                        Time
                      </p>
                      <p className="mt-0.5 flex items-center gap-1 text-xs font-semibold text-ink tabular-nums">
                        <Clock3 className="h-3.5 w-3.5 text-brand" />
                        {iv.time}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-subtle">
                        Mode
                      </p>
                      <p className="mt-0.5 flex items-center gap-1 text-xs font-semibold text-ink">
                        <Video className="h-3.5 w-3.5 text-brand" />
                        {iv.mode}
                      </p>
                    </div>
                  </div>

                  {iv.application?.candidate && (
                    <div className="mt-4 flex items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-xs font-bold text-brand">
                        {getInitials(iv.application.candidate.name)}
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-ink">
                          {iv.application.candidate.name}
                        </p>
                        <p className="text-xs text-ink-muted">
                          {iv.application.candidate.email}
                        </p>
                      </div>
                    </div>
                  )}

                  {iv.interviewerName && (
                    <p className="mt-3 flex items-center gap-1.5 text-xs text-ink-muted">
                      <User className="h-3.5 w-3.5 text-brand" />
                      <span>
                        <strong className="text-ink">Interviewer:</strong>{" "}
                        {iv.interviewerName}
                        {iv.interviewerEmail ? ` (${iv.interviewerEmail})` : ""}
                      </span>
                    </p>
                  )}

                  {iv.notes && (
                    <p className="mt-2 text-xs text-ink-muted">
                      <strong className="text-ink">Notes:</strong> {iv.notes}
                    </p>
                  )}

                  {iv.feedback && (
                    <div className="mt-3 rounded-lg border border-line-subtle bg-canvas px-3 py-2 text-xs text-ink">
                      <strong className="text-ink-muted">Feedback:</strong>{" "}
                      {iv.feedback}
                    </div>
                  )}

                  {isStaff && iv.evaluation?.recommendation && (
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-ink-muted">
                      <span className="rounded bg-brand-soft px-2 py-0.5 font-semibold text-brand">
                        {iv.evaluation.recommendation}
                      </span>
                      <span className="tabular-nums">
                        Tech {iv.evaluation.technicalKnowledge}/5 · Comm{" "}
                        {iv.evaluation.communication}/5 · Problem-solving{" "}
                        {iv.evaluation.problemSolving}/5
                      </span>
                    </div>
                  )}
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-line-subtle pt-4">
                  {iv.meetingLink ? (
                    <a
                      href={iv.meetingLink}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-brand-soft px-3 py-1.5 text-xs font-semibold text-brand hover:bg-indigo-100"
                    >
                      <Video className="h-3.5 w-3.5" />
                      Join Meeting
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : (
                    <span className="text-xs text-ink-subtle">
                      No meeting link provided
                    </span>
                  )}

                  {isStaff && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => openDetailModal(iv)}
                      >
                        Manage / Feedback
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => setCancelTarget(iv)}
                        aria-label="Cancel interview"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Schedule Interview Modal */}
      <Modal
        open={scheduleOpen}
        onClose={() => setScheduleOpen(false)}
        title="Schedule an Interview"
        subtitle="Select an application, assign an interviewer, and choose a non-conflicting time."
      >
        <form onSubmit={handleSchedule} className="space-y-4">
          <SelectField
            label="Candidate & Position"
            required
            value={scheduleForm.application}
            onChange={(e) =>
              setScheduleForm({ ...scheduleForm, application: e.target.value })
            }
          >
            <option value="">Select candidate / position...</option>
            {eligibleApps.map((a) => (
              <option key={a._id} value={a._id}>
                {a.candidate?.name || "Candidate"} — {a.job?.title || "Position"} (
                {a.status})
              </option>
            ))}
          </SelectField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <InputField
              label="Interview date"
              type="date"
              required
              value={scheduleForm.date}
              onChange={(e) =>
                setScheduleForm({ ...scheduleForm, date: e.target.value })
              }
            />
            <InputField
              label="Interview time"
              type="time"
              required
              value={scheduleForm.time}
              onChange={(e) =>
                setScheduleForm({ ...scheduleForm, time: e.target.value })
              }
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <InputField
              label="Interviewer name"
              placeholder="Vikram Rao"
              value={scheduleForm.interviewerName}
              onChange={(e) =>
                setScheduleForm({
                  ...scheduleForm,
                  interviewerName: e.target.value,
                })
              }
            />
            <InputField
              label="Interviewer email"
              type="email"
              placeholder="vikram@company.com"
              value={scheduleForm.interviewerEmail}
              onChange={(e) =>
                setScheduleForm({
                  ...scheduleForm,
                  interviewerEmail: e.target.value,
                })
              }
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <SelectField
              label="Mode"
              value={scheduleForm.mode}
              onChange={(e) =>
                setScheduleForm({ ...scheduleForm, mode: e.target.value })
              }
            >
              <option value="Online">Online (Video)</option>
              <option value="Offline">Offline (In-person)</option>
              <option value="Phone">Phone Screen</option>
            </SelectField>
            <InputField
              label="Meeting link / Location"
              placeholder="https://meet.google.com/..."
              value={scheduleForm.meetingLink}
              onChange={(e) =>
                setScheduleForm({
                  ...scheduleForm,
                  meetingLink: e.target.value,
                })
              }
            />
          </div>

          <TextareaField
            label="Interviewer notes"
            hint="Optional"
            rows={3}
            placeholder="Topics to cover, panel members, or preparation instructions..."
            value={scheduleForm.notes}
            onChange={(e) =>
              setScheduleForm({ ...scheduleForm, notes: e.target.value })
            }
          />

          <div className="flex justify-end gap-2.5 pt-2">
            <Button
              variant="secondary"
              onClick={() => setScheduleOpen(false)}
              disabled={scheduling}
            >
              Cancel
            </Button>
            <Button type="submit" loading={scheduling}>
              Confirm Schedule
            </Button>
          </div>
        </form>
      </Modal>

      {/* Manage / Feedback Modal */}
      <Modal
        open={Boolean(selectedIv)}
        onClose={() => setSelectedIv(null)}
        title="Manage Interview & Feedback"
        subtitle={
          selectedIv
            ? `${selectedIv.application?.candidate?.name || "Candidate"} — ${
                selectedIv.application?.job?.title || "Position"
              }`
            : ""
        }
        footer={
          selectedIv && (
            <>
              {isStaff && (
                <Button
                  variant="danger"
                  onClick={() => setCancelTarget(selectedIv)}
                  disabled={savingIv}
                  className="mr-auto"
                >
                  Cancel Interview
                </Button>
              )}
              <Button
                variant="secondary"
                onClick={() => setSelectedIv(null)}
                disabled={savingIv}
              >
                Close
              </Button>
              {isStaff && (
                <>
                  <Button
                    variant="danger"
                    loading={savingIv}
                    onClick={() => handleSaveInterview("Rejected")}
                  >
                    <XCircle className="h-4 w-4" />
                    Reject
                  </Button>
                  <Button
                    variant="success"
                    loading={savingIv}
                    onClick={() => handleSaveInterview("Selected")}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Mark Selected
                  </Button>
                  <Button
                    loading={savingIv}
                    onClick={() => handleSaveInterview()}
                  >
                    Save Details
                  </Button>
                </>
              )}
            </>
          )
        }
      >
        {selectedIv && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <InputField
                label="Date"
                type="date"
                value={editForm.date}
                disabled={!isStaff}
                onChange={(e) =>
                  setEditForm({ ...editForm, date: e.target.value })
                }
              />
              <InputField
                label="Time"
                type="time"
                value={editForm.time}
                disabled={!isStaff}
                onChange={(e) =>
                  setEditForm({ ...editForm, time: e.target.value })
                }
              />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <InputField
                label="Interviewer name"
                value={editForm.interviewerName}
                disabled={!isStaff}
                onChange={(e) =>
                  setEditForm({ ...editForm, interviewerName: e.target.value })
                }
              />
              <InputField
                label="Interviewer email"
                type="email"
                value={editForm.interviewerEmail}
                disabled={!isStaff}
                onChange={(e) =>
                  setEditForm({ ...editForm, interviewerEmail: e.target.value })
                }
              />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <SelectField
                label="Mode"
                value={editForm.mode}
                disabled={!isStaff}
                onChange={(e) =>
                  setEditForm({ ...editForm, mode: e.target.value })
                }
              >
                <option value="Online">Online</option>
                <option value="Offline">Offline</option>
                <option value="Phone">Phone</option>
              </SelectField>
              <SelectField
                label="Outcome"
                value={editForm.result}
                disabled={!isStaff}
                onChange={(e) =>
                  setEditForm({ ...editForm, result: e.target.value })
                }
              >
                <option value="Pending">Pending</option>
                <option value="Selected">Selected</option>
                <option value="Rejected">Rejected</option>
              </SelectField>
            </div>
            <InputField
              label="Meeting link"
              value={editForm.meetingLink}
              disabled={!isStaff}
              onChange={(e) =>
                setEditForm({ ...editForm, meetingLink: e.target.value })
              }
            />
            <TextareaField
              label="Session notes"
              rows={2}
              value={editForm.notes}
              disabled={!isStaff}
              onChange={(e) =>
                setEditForm({ ...editForm, notes: e.target.value })
              }
            />
            <TextareaField
              label="Interviewer feedback"
              rows={3}
              placeholder="Summarize overall written evaluation..."
              value={editForm.feedback}
              disabled={!isStaff}
              onChange={(e) =>
                setEditForm({ ...editForm, feedback: e.target.value })
              }
            />

            {isStaff && (
              <div className="space-y-3 rounded-control border border-line bg-canvas/50 p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-navy">
                  Structured Evaluation Scorecard (Confidential)
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {[
                    ["technicalKnowledge", "Technical Knowledge"],
                    ["communication", "Communication"],
                    ["problemSolving", "Problem-Solving"],
                    ["roleSuitability", "Role Suitability"],
                    ["relevantExperience", "Relevant Experience"],
                  ].map(([key, label]) => (
                    <SelectField
                      key={key}
                      label={label}
                      value={editForm.evaluation?.[key] || 4}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          evaluation: {
                            ...editForm.evaluation,
                            [key]: Number(e.target.value),
                          },
                        })
                      }
                    >
                      {[5, 4, 3, 2, 1].map((score) => (
                        <option key={score} value={score}>
                          {score} / 5
                        </option>
                      ))}
                    </SelectField>
                  ))}
                  <SelectField
                    label="Overall Recommendation"
                    value={editForm.evaluation?.recommendation || "Hire"}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        evaluation: {
                          ...editForm.evaluation,
                          recommendation: e.target.value,
                        },
                      })
                    }
                  >
                    <option value="Strong Hire">Strong Hire</option>
                    <option value="Hire">Hire</option>
                    <option value="Hold">Hold</option>
                    <option value="No Hire">No Hire</option>
                  </SelectField>
                </div>
                <InputField
                  label="Key strengths"
                  value={editForm.evaluation?.strengths || ""}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      evaluation: {
                        ...editForm.evaluation,
                        strengths: e.target.value,
                      },
                    })
                  }
                />
                <InputField
                  label="Areas for improvement"
                  value={editForm.evaluation?.improvements || ""}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      evaluation: {
                        ...editForm.evaluation,
                        improvements: e.target.value,
                      },
                    })
                  }
                />
              </div>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleCancelInterview}
        loading={cancelling}
        title="Cancel this interview?"
        description="This removes the scheduled interview from the calendar."
        confirmLabel="Cancel interview"
      />
    </AppShell>
  );
}
