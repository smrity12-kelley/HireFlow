import { Router } from "express";
import { User } from "../models/User.js";
import { Application } from "../models/Application.js";
import { Task } from "../models/Task.js";
import { Offer } from "../models/Offer.js";
import { Interview } from "../models/Interview.js";
import { allow, auth, STAFF_ROLES } from "../middleware/auth.js";
import { createNotification } from "../services/emailService.js";
import { getTenantFilter } from "../services/tenantMigration.js";

const router = Router();

router.get("/team", auth, allow("admin", "hr"), async (req, res) => {
  try {
    const members = await User.find({
      ...getTenantFilter(req.user),
      role: { $in: STAFF_ROLES },
    })
      .select("name email role")
      .sort({ name: 1 })
      .lean();
    res.json(members);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.put(
  "/applications/:id/owner",
  auth,
  allow("admin", "hr"),
  async (req, res) => {
    try {
      const tenantFilter = getTenantFilter(req.user);
      const { ownerId } = req.body;
      let ownerName = "";
      if (ownerId) {
        const owner = await User.findOne({
          _id: ownerId,
          ...tenantFilter,
          role: { $in: STAFF_ROLES },
        })
          .select("name")
          .lean();
        if (!owner) {
          return res.status(404).json({ message: "Team member not found" });
        }
        ownerName = owner.name;
      }

      const app = await Application.findOneAndUpdate(
        { _id: req.params.id, ...tenantFilter },
        {
          assignedTo: ownerId || null,
          assignedToName: ownerName || "",
        },
        { new: true }
      )
        .populate("candidate", "name email")
        .populate("job", "title")
        .lean();

      if (!app) {
        return res.status(404).json({ message: "Application not found" });
      }

      if (ownerId && String(ownerId) !== String(req.user.id)) {
        createNotification({
          userId: ownerId,
          category: "application",
          title: `Candidate ownership assigned`,
          description: `${app.candidate?.name || "Candidate"} (${
            app.job?.title || "Position"
          })`,
          link: "/applications",
        }).catch(() => {});
      }

      res.json(app);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);

router.get("/tasks", auth, allow("admin", "hr"), async (req, res) => {
  try {
    const { status = "", assignedTo = "" } = req.query;
    const filter = { ...getTenantFilter(req.user) };
    if (status) filter.status = status;
    if (assignedTo) filter.assignedTo = assignedTo;

    const tasks = await Task.find(filter)
      .populate("candidate", "name email")
      .populate({
        path: "application",
        populate: { path: "job", select: "title" },
      })
      .sort({ createdAt: -1 })
      .lean();
    res.json(tasks);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.post("/tasks", auth, allow("admin", "hr"), async (req, res) => {
  try {
    const tenantFilter = getTenantFilter(req.user);
    const {
      title,
      description,
      assignedTo,
      candidate,
      application,
      dueDate,
      priority = "medium",
    } = req.body;

    if (!title?.trim() || !assignedTo) {
      return res
        .status(400)
        .json({ message: "Task title and assignee are required." });
    }

    const assignee = await User.findOne({
      _id: assignedTo,
      ...tenantFilter,
      role: { $in: STAFF_ROLES },
    })
      .select("name")
      .lean();
    if (!assignee) {
      return res.status(404).json({ message: "Assignee not found in workspace" });
    }

    if (application) {
      const appExists = await Application.findOne({
        _id: application,
        ...tenantFilter,
      }).select("_id");
      if (!appExists) {
        return res.status(404).json({ message: "Application not found" });
      }
    }

    const task = await Task.create({
      title: title.trim(),
      description: description?.trim() || "",
      assignedTo,
      assignedToName: assignee.name,
      company: req.user.company || undefined,
      createdBy: req.user.id,
      createdByName: req.user.name,
      candidate: candidate || undefined,
      application: application || undefined,
      dueDate: dueDate || "",
      priority,
    });

    createNotification({
      userId: assignedTo,
      category: "system",
      title: `Task assigned: ${task.title}`,
      description: `Assigned by ${req.user.name}${dueDate ? ` · Due ${dueDate}` : ""}`,
      link: "/collaboration",
    }).catch(() => {});

    res.status(201).json(task);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.put("/tasks/:id", auth, allow("admin", "hr"), async (req, res) => {
  try {
    const allowed = ["title", "description", "status", "priority", "dueDate"];
    const updates = {};
    allowed.forEach((k) => {
      if (req.body[k] !== undefined) updates[k] = req.body[k];
    });
    const task = await Task.findOneAndUpdate(
      { _id: req.params.id, ...getTenantFilter(req.user) },
      updates,
      { new: true }
    );
    if (!task) {
      return res.status(404).json({ message: "Task not found" });
    }
    res.json(task);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.delete("/tasks/:id", auth, allow("admin", "hr"), async (req, res) => {
  try {
    const deleted = await Task.findOneAndDelete({
      _id: req.params.id,
      ...getTenantFilter(req.user),
    });
    if (!deleted) {
      return res.status(404).json({ message: "Task not found" });
    }
    res.json({ message: "Task deleted" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get("/activity", auth, allow("admin", "hr"), async (req, res) => {
  try {
    const tenantFilter = getTenantFilter(req.user);
    const [apps, tasks, interviews, offers] = await Promise.all([
      Application.find(tenantFilter)
        .populate("candidate", "name")
        .populate("job", "title")
        .sort({ updatedAt: -1 })
        .limit(8)
        .lean(),
      Task.find(tenantFilter).sort({ updatedAt: -1 }).limit(8).lean(),
      Interview.find(tenantFilter)
        .populate({
          path: "application",
          populate: [
            { path: "candidate", select: "name" },
            { path: "job", select: "title" },
          ],
        })
        .sort({ updatedAt: -1 })
        .limit(6)
        .lean(),
      Offer.find(tenantFilter)
        .populate("candidate", "name")
        .populate("job", "title")
        .sort({ updatedAt: -1 })
        .limit(6)
        .lean(),
    ]);

    const events = [
      ...apps.map((a) => ({
        id: `app-${a._id}`,
        kind: "pipeline",
        title: `${a.candidate?.name || "Candidate"} — ${a.job?.title || "Role"}`,
        detail: `Stage: ${a.status}${
          a.assignedToName ? ` · Owner: ${a.assignedToName}` : ""
        }`,
        timestamp: a.updatedAt || a.createdAt,
      })),
      ...tasks.map((t) => ({
        id: `task-${t._id}`,
        kind: "task",
        title: `Task: ${t.title}`,
        detail: `${t.assignedToName || "Member"} · ${t.status} (${t.priority})`,
        timestamp: t.updatedAt || t.createdAt,
      })),
      ...interviews.map((iv) => ({
        id: `iv-${iv._id}`,
        kind: "interview",
        title: `Interview: ${iv.application?.candidate?.name || "Candidate"}`,
        detail: `${iv.application?.job?.title || "Role"} · ${iv.result}${
          iv.evaluation?.recommendation
            ? ` (${iv.evaluation.recommendation})`
            : ""
        }`,
        timestamp: iv.updatedAt || iv.createdAt,
      })),
      ...offers.map((o) => ({
        id: `offer-${o._id}`,
        kind: "offer",
        title: `Offer: ${o.candidate?.name || "Candidate"} (${o.designation})`,
        detail: `${o.compensation} · Status: ${o.status}`,
        timestamp: o.updatedAt || o.createdAt,
      })),
    ]
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      .slice(0, 20);

    res.json(events);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
