import { Router } from "express";
import { EmailTemplate } from "../models/EmailTemplate.js";
import { EmailLog } from "../models/EmailLog.js";
import { Notification } from "../models/Notification.js";
import { Application } from "../models/Application.js";
import { Interview } from "../models/Interview.js";
import { allow, auth } from "../middleware/auth.js";
import {
  dispatchEmailLog,
  ensureDefaultTemplates,
  renderTemplateString,
} from "../services/emailService.js";
import { getTenantFilter } from "../services/tenantMigration.js";

const router = Router();

router.get(
  "/communications/templates",
  auth,
  allow("admin", "hr"),
  async (_req, res) => {
    try {
      await ensureDefaultTemplates();
      const templates = await EmailTemplate.find().sort({ name: 1 }).lean();
      res.json(templates);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);

router.put(
  "/communications/templates/:key",
  auth,
  allow("admin", "hr"),
  async (req, res) => {
    try {
      await ensureDefaultTemplates();
      const { subject, body, requiresApproval } = req.body;
      const updated = await EmailTemplate.findOneAndUpdate(
        { key: req.params.key },
        {
          ...(subject !== undefined ? { subject } : {}),
          ...(body !== undefined ? { body } : {}),
          ...(requiresApproval !== undefined ? { requiresApproval } : {}),
          updatedBy: req.user.id,
        },
        { new: true }
      );
      if (!updated) {
        return res.status(404).json({ message: "Template not found" });
      }
      res.json(updated);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);

router.get(
  "/communications/logs",
  auth,
  allow("admin", "hr"),
  async (req, res) => {
    try {
      const { status = "" } = req.query;
      const filter = { ...getTenantFilter(req.user) };
      if (status) filter.status = status;

      const logs = await EmailLog.find(filter)
        .populate("candidate", "name email")
        .populate("approvedBy", "name")
        .sort({ createdAt: -1 })
        .limit(100)
        .lean();
      res.json(logs);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);

router.post(
  "/communications/send",
  auth,
  allow("admin", "hr"),
  async (req, res) => {
    try {
      const {
        recipientEmail,
        recipientName,
        templateKey,
        subject,
        body,
        requireApproval = false,
        applicationId,
        candidateId,
      } = req.body;

      if (!recipientEmail || !subject || !body) {
        return res.status(400).json({
          message: "Recipient email, subject, and message body are required.",
        });
      }

      const log = await EmailLog.create({
        recipientEmail: recipientEmail.trim(),
        recipientName: recipientName?.trim() || "",
        templateKey: templateKey || "custom",
        subject: renderTemplateString(subject, {
          candidateName: recipientName || "Candidate",
        }),
        body: renderTemplateString(body, {
          candidateName: recipientName || "Candidate",
        }),
        status: "pending_approval",
        application: applicationId || undefined,
        candidate: candidateId || undefined,
        company: req.user.company || undefined,
        createdBy: req.user.id,
      });

      if (!requireApproval) {
        log.approvedBy = req.user.id;
        await dispatchEmailLog(log);
      }

      res.status(201).json(log);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);

router.post(
  "/communications/logs/:id/approve",
  auth,
  allow("admin", "hr"),
  async (req, res) => {
    try {
      const log = await EmailLog.findOne({
        _id: req.params.id,
        ...getTenantFilter(req.user),
      });
      if (!log) {
        return res.status(404).json({ message: "Email log not found" });
      }
      if (req.body.subject) log.subject = req.body.subject;
      if (req.body.body) log.body = req.body.body;
      log.approvedBy = req.user.id;
      await dispatchEmailLog(log);
      res.json(log);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);

router.post(
  "/communications/logs/:id/retry",
  auth,
  allow("admin", "hr"),
  async (req, res) => {
    try {
      const log = await EmailLog.findOne({
        _id: req.params.id,
        ...getTenantFilter(req.user),
      });
      if (!log) {
        return res.status(404).json({ message: "Email log not found" });
      }
      await dispatchEmailLog(log);
      res.json(log);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);

router.get("/notifications", auth, async (req, res) => {
  try {
    let items = await Notification.find({ user: req.user.id })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();

    if (items.length === 0) {
      const seed = [];
      if (req.user.role === "candidate") {
        const apps = await Application.find({ candidate: req.user.id })
          .populate("job", "title")
          .sort({ updatedAt: -1 })
          .limit(5)
          .lean();
        apps.forEach((a) =>
          seed.push({
            user: req.user.id,
            category: "application",
            title: `${a.job?.title || "Application"} — ${a.status}`,
            description: `Current status: ${a.status}`,
            link: "/applications",
            read: false,
          })
        );
      } else {
        const tenantFilter = getTenantFilter(req.user);
        const [apps, ivs] = await Promise.all([
          Application.find(tenantFilter)
            .populate("candidate", "name")
            .populate("job", "title")
            .sort({ createdAt: -1 })
            .limit(4)
            .lean(),
          Interview.find({ ...tenantFilter, result: "Pending" })
            .populate({
              path: "application",
              populate: [
                { path: "candidate", select: "name" },
                { path: "job", select: "title" },
              ],
            })
            .sort({ createdAt: -1 })
            .limit(3)
            .lean(),
        ]);
        apps.forEach((a) =>
          seed.push({
            user: req.user.id,
            category: "application",
            title: `Application from ${a.candidate?.name || "Candidate"}`,
            description: `${a.job?.title || "Position"} · ${a.status}`,
            link: "/applications",
            read: false,
          })
        );
        ivs.forEach((iv) =>
          seed.push({
            user: req.user.id,
            category: "interview",
            title: `Interview: ${iv.application?.candidate?.name || "Candidate"}`,
            description: `${iv.application?.job?.title || "Position"} · ${iv.date} ${iv.time}`,
            link: "/interviews",
            read: false,
          })
        );
      }

      if (seed.length > 0) {
        await Notification.insertMany(seed);
        items = await Notification.find({ user: req.user.id })
          .sort({ createdAt: -1 })
          .limit(20)
          .lean();
      }
    }

    res.json(
      items.map((n) => ({
        ...n,
        id: String(n._id),
        timestamp: n.createdAt,
      }))
    );
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.put("/notifications/read-all", auth, async (req, res) => {
  try {
    await Notification.updateMany(
      { user: req.user.id, read: false },
      { $set: { read: true } }
    );
    res.json({ message: "All notifications marked as read" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.put("/notifications/:id/read", auth, async (req, res) => {
  try {
    const updated = await Notification.findOneAndUpdate(
      { _id: req.params.id, user: req.user.id },
      { $set: { read: true } },
      { new: true }
    );
    if (!updated) {
      return res.status(404).json({ message: "Notification not found" });
    }
    res.json(updated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
