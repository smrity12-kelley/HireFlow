import { Router } from "express";
import { Offer } from "../models/Offer.js";
import { Application } from "../models/Application.js";
import { allow, auth, isStaffRole } from "../middleware/auth.js";
import { createNotification } from "../services/emailService.js";
import { getTenantFilter } from "../services/tenantMigration.js";

const router = Router();

router.get("/", auth, async (req, res) => {
  try {
    const isStaff = isStaffRole(req.user.role);
    const filter = isStaff
      ? getTenantFilter(req.user)
      : {
          candidate: req.user.id,
          status: { $in: ["sent", "accepted", "declined"] },
        };

    const offers = await Offer.find(filter)
      .populate("candidate", "name email phone")
      .populate("job", "title location type")
      .populate("createdBy", "name")
      .sort({ createdAt: -1 })
      .lean();

    res.json(offers);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.post("/", auth, allow("admin", "hr"), async (req, res) => {
  try {
    const {
      candidate,
      job,
      application,
      designation,
      compensation,
      bonus,
      joiningDate,
      terms,
      status = "draft",
    } = req.body;

    if (!candidate || !job || !designation?.trim() || !compensation?.trim() || !joiningDate) {
      return res.status(400).json({
        message:
          "Candidate, job, designation, compensation, and joining date are required.",
      });
    }

    const offer = await Offer.create({
      candidate,
      job,
      company: req.user.company || undefined,
      application: application || undefined,
      designation: designation.trim(),
      compensation: compensation.trim(),
      bonus: bonus?.trim() || "",
      joiningDate,
      terms: terms?.trim() || "",
      status,
      createdBy: req.user.id,
      history: [
        {
          action: `Created offer (${status})`,
          actorName: req.user.name,
        },
      ],
    });

    const populated = await Offer.findById(offer._id)
      .populate("candidate", "name email phone")
      .populate("job", "title location type")
      .lean();

    res.status(201).json(populated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.put("/:id", auth, async (req, res) => {
  try {
    const offer = await Offer.findById(req.params.id);
    if (!offer) {
      return res.status(404).json({ message: "Offer not found" });
    }

    const isStaff = ["admin", "hr", "recruiter", "hiring_manager", "super_admin"].includes(
      req.user.role
    );
    const isOwnerCandidate = String(offer.candidate) === String(req.user.id);

    if (!isStaff && !isOwnerCandidate) {
      return res.status(403).json({ message: "Access denied" });
    }
    if (isStaff && !isOwnerCandidate && req.user.role !== "super_admin") {
      if (!req.user.company || String(offer.company) !== String(req.user.company)) {
        return res.status(404).json({ message: "Offer not found" });
      }
    }

    // Candidates can only accept or decline a sent offer
    if (!isStaff) {
      const { status } = req.body;
      if (!["accepted", "declined"].includes(status) || offer.status !== "sent") {
        return res
          .status(403)
          .json({ message: "You can only accept or decline a sent offer." });
      }
      offer.status = status;
      offer.history.push({
        action: `Candidate ${status} offer`,
        actorName: req.user.name,
      });
    } else {
      const editable = [
        "designation",
        "compensation",
        "bonus",
        "joiningDate",
        "terms",
      ];
      editable.forEach((f) => {
        if (req.body[f] !== undefined) offer[f] = req.body[f];
      });

      if (req.body.status && req.body.status !== offer.status) {
        offer.status = req.body.status;
        if (req.body.status === "approved") {
          offer.approvedBy = req.user.id;
          offer.approvedByName = req.user.name;
        }
        offer.history.push({
          action: `Status moved to ${req.body.status}`,
          actorName: req.user.name,
          note: req.body.note || undefined,
        });
      }
    }

    await offer.save();

    if (offer.status === "sent") {
      createNotification({
        userId: offer.candidate,
        category: "application",
        title: `Offer received: ${offer.designation}`,
        description: `Compensation: ${offer.compensation} · Joining ${offer.joiningDate}`,
        link: "/offers",
      }).catch(() => {});
    }

    // Sync application status to Hired when candidate accepts offer
    if (offer.status === "accepted" && offer.application) {
      const app = await Application.findById(offer.application);
      if (app && app.status !== "Hired") {
        const prev = app.status;
        app.status = "Hired";
        app.stageHistory.push({
          from: prev,
          to: "Hired",
          changedBy: req.user.id,
          changedByName: req.user.name,
          note: "Offer accepted",
          changedAt: new Date(),
        });
        await app.save();
      }
    }

    const populated = await Offer.findById(offer._id)
      .populate("candidate", "name email phone")
      .populate("job", "title location type")
      .lean();

    res.json(populated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
