import { Router } from "express";
import { APPLICATION_STATUSES, Application } from "../models/Application.js";
import { Interview } from "../models/Interview.js";
import { Job } from "../models/Job.js";
import { User } from "../models/User.js";
import { allow, auth, isStaffRole } from "../middleware/auth.js";
import {
  createNotification,
  notifyStaff,
  queueCandidateEmail,
} from "../services/emailService.js";
import { recordAudit } from "../services/auditService.js";
import { getTenantFilter } from "../services/tenantMigration.js";

const router = Router();

router.post("/", auth, allow("candidate"), async (req, res) => {
  try {
    const { jobId, coverLetter = "" } = req.body;

    const existing = await Application.findOne({
      candidate: req.user.id,
      job: jobId,
    });

    if (existing) {
      return res.status(409).json({ message: "Already applied" });
    }

    const job = await Job.findById(jobId);
    if (!job) {
      return res.status(404).json({ message: "Job not found" });
    }
    if (job.status && job.status !== "open") {
      return res
        .status(400)
        .json({ message: "This position is no longer accepting applications" });
    }

    const application = await Application.create({
      candidate: req.user.id,
      job: jobId,
      company: job.company || undefined,
      coverLetter,
      stageHistory: [
        {
          from: null,
          to: "Applied",
          changedBy: req.user.id,
          changedByName: req.user.name,
          note: "Initial application submitted",
        },
      ],
    });

    const cand = await User.findById(req.user.id).select("name email").lean();
    if (cand) {
      notifyStaff({
        company: job.company,
        category: "application",
        title: `New application from ${cand.name}`,
        description: `${job.title} · Applied`,
        link: "/applications",
      }).catch(() => {});
      queueCandidateEmail({
        templateKey: "application_confirmation",
        recipientEmail: cand.email,
        recipientName: cand.name,
        vars: { jobTitle: job.title, status: "Applied" },
        applicationId: application._id,
        candidateId: cand._id,
        company: job.company,
      }).catch(() => {});
    }

    res.status(201).json(application);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get("/my", auth, allow("candidate"), async (req, res) => {
  try {
    const applications = await Application.find({ candidate: req.user.id })
      .populate("job")
      .sort({ createdAt: -1 })
      .lean();

    res.json(applications);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get("/", auth, allow("admin", "hr"), async (req, res) => {
  try {
    const { status = "", jobId = "", search = "" } = req.query;
    const filter = { ...getTenantFilter(req.user) };
    if (status) filter.status = status;
    if (jobId) filter.job = jobId;

    let applications = await Application.find(filter)
      .populate(
        "candidate",
        "name email phone skills education experience resume"
      )
      .populate("job", "title location type salary status")
      .sort({ createdAt: -1 })
      .lean();

    if (search.trim()) {
      const s = search.trim().toLowerCase();
      applications = applications.filter(
        (a) =>
          a.candidate?.name?.toLowerCase().includes(s) ||
          a.candidate?.email?.toLowerCase().includes(s) ||
          a.job?.title?.toLowerCase().includes(s)
      );
    }

    res.json(applications);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get("/:id", auth, async (req, res) => {
  try {
    const application = await Application.findById(req.params.id)
      .populate(
        "candidate",
        "name email phone skills education experience resume"
      )
      .populate("job", "title location type salary experience status deadline")
      .lean();

    if (!application) {
      return res.status(404).json({ message: "Application not found" });
    }

    const isOwner = String(application.candidate?._id) === String(req.user.id);
    const isStaff = isStaffRole(req.user.role);

    if (!isOwner && !isStaff) {
      return res.status(403).json({ message: "Access denied" });
    }
    if (isStaff && !isOwner) {
      const sameCompany =
        req.user.role === "super_admin" ||
        (req.user.company &&
          String(application.company) === String(req.user.company));
      if (!sameCompany) {
        return res.status(404).json({ message: "Application not found" });
      }
    }

    const interviews = await Interview.find({ application: application._id })
      .sort({ date: -1, time: -1 })
      .lean();

    // Never expose internal recruiter notes to candidates
    const sanitized = isStaff
      ? application
      : { ...application, notes: undefined };

    res.json({ ...sanitized, interviews });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.put("/:id/status", auth, allow("admin", "hr"), async (req, res) => {
  try {
    const { status, note } = req.body;
    if (!APPLICATION_STATUSES.includes(status)) {
      return res.status(400).json({ message: "Invalid application status" });
    }

    const existing = await Application.findOne({
      _id: req.params.id,
      ...getTenantFilter(req.user),
    });
    if (!existing) {
      return res.status(404).json({ message: "Application not found" });
    }

    const previousStatus = existing.status;
    existing.status = status;

    if (previousStatus !== status) {
      existing.stageHistory.push({
        from: previousStatus,
        to: status,
        changedBy: req.user.id,
        changedByName: req.user.name,
        note: note || undefined,
        changedAt: new Date(),
      });
    }

    await existing.save();

    const populated = await Application.findById(existing._id)
      .populate("candidate", "name email phone skills resume")
      .populate("job", "title location")
      .lean();

    if (previousStatus !== status && populated?.candidate) {
      await recordAudit({
        req,
        company: populated.company,
        action: "application.status_change",
        targetType: "Application",
        targetId: populated._id,
        details: `${populated.candidate.name} (${populated.job?.title || "Role"}): ${previousStatus} → ${status}`,
      });

      createNotification({
        userId: populated.candidate._id,
        category: "application",
        title: `${populated.job?.title || "Application"} — ${status}`,
        description: `Your application status was updated from ${previousStatus} to ${status}.`,
        link: "/applications",
      }).catch(() => {});

      const templateKey =
        status === "Shortlisted"
          ? "shortlisted"
          : status === "Selected" || status === "Hired"
          ? "selected"
          : status === "Rejected"
          ? "rejected"
          : "status_update";

      queueCandidateEmail({
        templateKey,
        recipientEmail: populated.candidate.email,
        recipientName: populated.candidate.name,
        vars: {
          jobTitle: populated.job?.title || "Position",
          status,
        },
        applicationId: populated._id,
        candidateId: populated.candidate._id,
        company: populated.company,
        createdBy: req.user.id,
        autoSendIfNoApproval: false,
      }).catch(() => {});
    }

    res.json(populated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.post("/:id/notes", auth, allow("admin", "hr"), async (req, res) => {
  try {
    const { text } = req.body;
    if (!text?.trim()) {
      return res.status(400).json({ message: "Note text is required" });
    }

    const application = await Application.findOne({
      _id: req.params.id,
      ...getTenantFilter(req.user),
    });
    if (!application) {
      return res.status(404).json({ message: "Application not found" });
    }

    application.notes.push({
      author: req.user.id,
      authorName: req.user.name,
      text: text.trim(),
      createdAt: new Date(),
    });

    await application.save();

    const populated = await Application.findById(application._id)
      .populate(
        "candidate",
        "name email phone skills education experience resume"
      )
      .populate("job", "title location type salary status")
      .lean();

    const interviews = await Interview.find({ application: application._id })
      .sort({ date: -1, time: -1 })
      .lean();

    res.status(201).json({ ...populated, interviews });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
