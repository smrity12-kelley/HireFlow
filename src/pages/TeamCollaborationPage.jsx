import React, { useCallback, useEffect, useState } from "react";
import {
  Activity,
  CheckSquare,
  Plus,
  Trash2,
  UserCheck,
} from "lucide-react";
import { AppShell, PageHeader } from "../components/layout/AppShell";
import { Button } from "../components/ui/Button";
import { Card, CardHeader } from "../components/ui/Card";
import { StatusBadge } from "../components/ui/Badge";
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
import { useToast } from "../context/ToastContext";
import { api, formatRelativeTime, getErrorMessage } from "../lib/api";

const PRIORITY_STYLES = {
  high: "bg-status-dangerBg text-status-danger border-status-dangerBorder",
  medium: "bg-status-warningBg text-status-warning border-status-warningBorder",
  low: "bg-slate-100 text-ink-muted border-line",
};

export function TeamCollaborationPage() {
  const toast = useToast();

  const [team, setTeam] = useState([]);
  const [apps, setApps] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [activity, setActivity] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [creatingTask, setCreatingTask] = useState(false);
  const [taskForm, setTaskForm] = useState({
    title: "",
    description: "",
    assignedTo: "",
    application: "",
    dueDate: "",
    priority: "medium",
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [teamRes, appsRes, tasksRes, actRes] = await Promise.all([
        api.get("/collaboration/team"),
        api.get("/applications"),
        api.get("/collaboration/tasks"),
        api.get("/collaboration/activity"),
      ]);
      const teamList = Array.isArray(teamRes.data) ? teamRes.data : [];
      setTeam(teamList);
      setApps(Array.isArray(appsRes.data) ? appsRes.data : []);
      setTasks(Array.isArray(tasksRes.data) ? tasksRes.data : []);
      setActivity(Array.isArray(actRes.data) ? actRes.data : []);
      if (teamList.length && !taskForm.assignedTo) {
        setTaskForm((f) => ({ ...f, assignedTo: teamList[0]._id }));
      }
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load collaboration workspace."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleAssignOwner = async (appId, ownerId) => {
    try {
      await api.put(`/collaboration/applications/${appId}/owner`, { ownerId });
      toast.success("Owner updated", "Candidate ownership assigned.");
      loadAll();
    } catch (err) {
      toast.error("Assignment failed", getErrorMessage(err));
    }
  };

  const handleCreateTask = async (e) => {
    e.preventDefault();
    setCreatingTask(true);
    try {
      await api.post("/collaboration/tasks", taskForm);
      toast.success("Task assigned", "Team member notified.");
      setTaskModalOpen(false);
      setTaskForm((f) => ({
        ...f,
        title: "",
        description: "",
        application: "",
        dueDate: "",
      }));
      loadAll();
    } catch (err) {
      toast.error("Task creation failed", getErrorMessage(err));
    } finally {
      setCreatingTask(false);
    }
  };

  const handleTaskStatus = async (taskId, status) => {
    try {
      await api.put(`/collaboration/tasks/${taskId}`, { status });
      toast.success("Task updated");
      loadAll();
    } catch (err) {
      toast.error("Update failed", getErrorMessage(err));
    }
  };

  const handleDeleteTask = async (taskId) => {
    try {
      await api.delete(`/collaboration/tasks/${taskId}`);
      toast.success("Task deleted");
      loadAll();
    } catch (err) {
      toast.error("Delete failed", getErrorMessage(err));
    }
  };

  return (
    <AppShell>
      <PageHeader
        kicker="Team Collaboration"
        title="Tasks, Ownership & Activity"
        description="Assign candidate owners, delegate hiring tasks with notifications, and follow unified team activity."
        action={
          <Button onClick={() => setTaskModalOpen(true)}>
            <Plus className="h-4 w-4" />
            Assign Task
          </Button>
        }
      />

      {error ? (
        <ErrorState description={error} onRetry={loadAll} />
      ) : loading ? (
        <TableSkeleton rows={6} />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Tasks & Candidate Ownership */}
          <div className="space-y-6 lg:col-span-7">
            <Card padding="p-5">
              <CardHeader
                title="Assigned Hiring Tasks"
                subtitle={`${tasks.length} active or completed tasks`}
              />
              {tasks.length === 0 ? (
                <EmptyState
                  icon={CheckSquare}
                  title="No team tasks yet"
                  description="Assign follow-ups, resume reviews, or offer preparations to teammates."
                />
              ) : (
                <div className="space-y-2.5">
                  {tasks.map((t) => (
                    <div
                      key={t._id}
                      className="flex flex-col justify-between gap-3 rounded-control border border-line bg-canvas/50 p-3.5 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${
                              PRIORITY_STYLES[t.priority] || ""
                            }`}
                          >
                            {t.priority}
                          </span>
                          <p className="text-sm font-bold text-navy">
                            {t.title}
                          </p>
                        </div>
                        {t.description && (
                          <p className="mt-1 text-xs text-ink-muted">
                            {t.description}
                          </p>
                        )}
                        <p className="mt-1 text-[11px] text-ink-subtle">
                          Owner: <strong className="text-ink">{t.assignedToName}</strong>
                          {t.dueDate ? ` · Due ${t.dueDate}` : ""}
                          {t.application?.job?.title
                            ? ` · ${t.application.job.title}`
                            : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <select
                          value={t.status}
                          onChange={(e) =>
                            handleTaskStatus(t._id, e.target.value)
                          }
                          className="h-8 rounded-lg border border-line bg-white px-2 text-xs font-semibold text-ink"
                        >
                          <option value="pending">Pending</option>
                          <option value="in_progress">In Progress</option>
                          <option value="completed">Completed</option>
                        </select>
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => handleDeleteTask(t._id)}
                          aria-label="Delete task"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card padding="p-5">
              <CardHeader
                title="Candidate Ownership"
                subtitle="Assign primary recruiters responsible for each application"
              />
              {apps.length === 0 ? (
                <EmptyState
                  icon={UserCheck}
                  title="No applications to assign"
                  description="Applications appear here once candidates apply."
                />
              ) : (
                <div className="divide-y divide-line-subtle">
                  {apps.slice(0, 12).map((a) => (
                    <div
                      key={a._id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-navy">
                          {a.candidate?.name || "Candidate"}
                        </p>
                        <p className="truncate text-xs text-ink-muted">
                          {a.job?.title || "Position"}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={a.status} />
                        <select
                          aria-label="Assign owner"
                          value={a.assignedTo || ""}
                          onChange={(e) =>
                            handleAssignOwner(a._id, e.target.value)
                          }
                          className="h-8 rounded-lg border border-line bg-white px-2 text-xs font-medium text-ink"
                        >
                          <option value="">Unassigned</option>
                          {team.map((m) => (
                            <option key={m._id} value={m._id}>
                              {m.name} ({m.role})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          {/* Unified Team Activity Timeline */}
          <div className="lg:col-span-5">
            <Card padding="p-5">
              <CardHeader
                title="Recruitment Team Activity"
                subtitle="Live timeline across pipeline, tasks, interviews & offers"
              />
              {activity.length === 0 ? (
                <EmptyState
                  icon={Activity}
                  title="No activity yet"
                  description="Team actions appear here automatically."
                />
              ) : (
                <div className="space-y-4">
                  {activity.map((ev) => (
                    <div key={ev.id} className="flex items-start gap-3">
                      <div className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand" />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-navy">
                          {ev.title}
                        </p>
                        <p className="text-[11px] text-ink-muted">
                          {ev.detail} · {formatRelativeTime(ev.timestamp)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* Assign Task Modal */}
      <Modal
        open={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        title="Assign Recruitment Task"
        subtitle="The assigned teammate receives a workspace notification immediately."
      >
        <form onSubmit={handleCreateTask} className="space-y-4">
          <InputField
            label="Task title"
            required
            placeholder="Conduct reference check for candidate"
            value={taskForm.title}
            onChange={(e) =>
              setTaskForm({ ...taskForm, title: e.target.value })
            }
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <SelectField
              label="Assign to"
              required
              value={taskForm.assignedTo}
              onChange={(e) =>
                setTaskForm({ ...taskForm, assignedTo: e.target.value })
              }
            >
              {team.map((m) => (
                <option key={m._id} value={m._id}>
                  {m.name} ({m.role})
                </option>
              ))}
            </SelectField>
            <SelectField
              label="Priority"
              value={taskForm.priority}
              onChange={(e) =>
                setTaskForm({ ...taskForm, priority: e.target.value })
              }
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </SelectField>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <SelectField
              label="Related application (optional)"
              value={taskForm.application}
              onChange={(e) =>
                setTaskForm({ ...taskForm, application: e.target.value })
              }
            >
              <option value="">None</option>
              {apps.map((a) => (
                <option key={a._id} value={a._id}>
                  {a.candidate?.name} — {a.job?.title}
                </option>
              ))}
            </SelectField>
            <InputField
              label="Due date"
              type="date"
              value={taskForm.dueDate}
              onChange={(e) =>
                setTaskForm({ ...taskForm, dueDate: e.target.value })
              }
            />
          </div>
          <TextareaField
            label="Description"
            rows={3}
            value={taskForm.description}
            onChange={(e) =>
              setTaskForm({ ...taskForm, description: e.target.value })
            }
          />
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => setTaskModalOpen(false)}
              disabled={creatingTask}
            >
              Cancel
            </Button>
            <Button type="submit" loading={creatingTask}>
              Assign Task
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
