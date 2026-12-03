import { Router } from "express";
import { Application } from "../models/Application.js";
import { Interview } from "../models/Interview.js";
import { allow, auth, requirePermission } from "../middleware/auth.js";
import {
  createNotification,
  queueCandidateEmail,
} from "../services/emailService.js";
import { getTenantFilter } from "../services/tenantMigration.js";

const router = Router();

router.post(
  "/",
  auth,
  requirePermission("schedule_interviews"),
  async (req, res) => {
    try {
      const {
        application,
        date,
        time,
        mode = "Online",
        meetingLink,
        interviewerName,
        interviewerEmail,
        notes,
      } = req.body;

      if (!application || !date || !time) {
        return res
          .status(400)
          .json({ message: "Application, date and time are required" });
      }

      const tenantFilter = getTenantFilter(req.user);
      const applicationExists = await Application.findOne({
        _id: application,
        ...tenantFilter,
      });
      if (!applicationExists) {
        return res.status(404).json({ message: "Application not found" });
      }

      const companyId = applicationExists.company || req.user.company;

      const duplicateSlot = await Interview.findOne({
        application,
        date,
        time,
        result: "Pending",
      });
      if (duplicateSlot) {
        return res.status(409).json({
          message:
            "An interview is already scheduled for this application at that date and time",
        });
      }

      if (interviewerEmail?.trim()) {
        const interviewerConflict = await Interview.findOne({
          company: companyId,
          interviewerEmail: interviewerEmail.trim().toLowerCase(),
          date,
          time,
          result: "Pending",
        });
        if (interviewerConflict) {
          return res.status(409).json({
            message: `Interviewer (${interviewerEmail.trim()}) already has an interview at ${date} ${time}`,
          });
        }
      }

      const interview = await Interview.create({
        application,
        company: companyId,
        date,
        time,
        mode,
        meetingLink,
        interviewerName: interviewerName?.trim() || undefined,
        interviewerEmail: interviewerEmail?.trim().toLowerCase() || undefined,
        notes,
      });

      if (applicationExists.status !== "Interview") {
        const prevStatus = applicationExists.status;
        applicationExists.status = "Interview";
        applicationExists.stageHistory.push({
          from: prevStatus,
          to: "Interview",
          changedBy: req.user.id,
          changedByName: req.user.name,
          note: `Interview scheduled for ${date} at ${time}`,
          changedAt: new Date(),
        });
        await applicationExists.save();
      }

      const populated = await Interview.findById(interview._id).populate({
        path: "application",
        populate: [
          { path: "candidate", select: "name email phone" },
          { path: "job", select: "title location" },
        ],
      });

      if (populated?.application?.candidate) {
        const cand = populated.application.candidate;
        const jobTitle = populated.application.job?.title || "Position";
        createNotification({
          userId: cand._id,
          category: "interview",
          title: `Interview scheduled for ${jobTitle}`,
          description: `${date} at ${time} (${mode})`,
          link: "/interviews",
        }).catch(() => {});

        queueCandidateEmail({
          templateKey: "interview_invitation",
          recipientEmail: cand.email,
          recipientName: cand.name,
          vars: {
            jobTitle,
            date,
            time,
            mode,
            meetingLink: meetingLink || "Details in HireFlow portal",
          },
          applicationId: populated.application._id,
          candidateId: cand._id,
          company: companyId,
          createdBy: req.user.id,
          autoSendIfNoApproval: false,
        }).catch(() => {});
      }

      res.status(201).json(populated);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);

router.get("/my", auth, allow("candidate"), async (req, res) => {
  try {
    const applications = await Application.find({
      candidate: req.user.id,
    }).select("_id");
    const applicationIds = applications.map((a) => a._id);

    const interviews = await Interview.find({
      application: { $in: applicationIds },
    })
      .select("-evaluation")
      .populate({
        path: "application",
        populate: [
          { path: "candidate", select: "name email phone" },
          { path: "job", select: "title location type" },
        ],
      })
      .sort({ date: 1, time: 1 });

    res.json(interviews);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get(
  "/",
  auth,
  requirePermission("schedule_interviews"),
  async (req, res) => {
    try {
      const interviews = await Interview.find(getTenantFilter(req.user))
        .populate({
          path: "application",
          populate: [
            { path: "candidate", select: "name email phone skills resume" },
            { path: "job", select: "title location type" },
          ],
        })
        .sort({ date: 1, time: 1 });

      res.json(interviews);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);

router.put(
  "/:id",
  auth,
  requirePermission("submit_feedback"),
  async (req, res) => {
    try {
      const allowed = [
        "date",
        "time",
        "mode",
        "meetingLink",
        "interviewerName",
        "interviewerEmail",
        "notes",
        "feedback",
        "evaluation",
        "result",
      ];
      const updates = {};
      allowed.forEach((key) => {
        if (req.body[key] !== undefined) updates[key] = req.body[key];
      });

      if (updates.evaluation && typeof updates.evaluation === "object") {
        updates.evaluation = {
          ...updates.evaluation,
          submittedBy: req.user.id,
          submittedByName: req.user.name,
          submittedAt: new Date(),
        };
      }

      if (updates.interviewerEmail) {
        updates.interviewerEmail = updates.interviewerEmail.trim().toLowerCase();
      }

      const interview = await Interview.findOneAndUpdate(
        { _id: req.params.id, ...getTenantFilter(req.user) },
        updates,
        { new: true }
      ).populate({
        path: "application",
        populate: [
          { path: "candidate", select: "name email phone" },
          { path: "job", select: "title location" },
        ],
      });

      if (!interview) {
        return res.status(404).json({ message: "Interview not found" });
      }

      if (
        updates.result !== undefined &&
        interview.result &&
        interview.result !== "Pending"
      ) {
        const appDoc = await Application.findById(
          interview.application._id || interview.application
        );
        if (appDoc) {
          const nextStatus =
            interview.result === "Selected" ? "Selected" : "Rejected";
          if (appDoc.status !== nextStatus) {
            const prev = appDoc.status;
            appDoc.status = nextStatus;
            appDoc.stageHistory.push({
              from: prev,
              to: nextStatus,
              changedBy: req.user.id,
              changedByName: req.user.name,
              note: `Interview outcome recorded: ${interview.result}`,
              changedAt: new Date(),
            });
            await appDoc.save();
          }
        }
      }

      res.json(interview);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);

router.delete(
  "/:id",
  auth,
  requirePermission("schedule_interviews"),
  async (req, res) => {
    try {
      const deleted = await Interview.findOneAndDelete({
        _id: req.params.id,
        ...getTenantFilter(req.user),
      });
      if (!deleted) {
        return res.status(404).json({ message: "Interview not found" });
      }
      res.json({ message: "Interview cancelled" });
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);

export default router;
