import { Router } from "express";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import multer from "multer";
import { Job } from "../models/Job.js";
import { User } from "../models/User.js";
import { Application } from "../models/Application.js";
import { Document } from "../models/Document.js";
import { escapeRegex } from "../middleware/auth.js";
import { notifyStaff, queueCandidateEmail } from "../services/emailService.js";

const router = Router();

const careerUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const lower = (file.originalname || "").toLowerCase();
    const okExt =
      lower.endsWith(".pdf") ||
      lower.endsWith(".doc") ||
      lower.endsWith(".docx");
    if (!okExt) {
      return cb(new Error("Resume must be PDF, DOC, or DOCX (max 5 MB)."));
    }
    cb(null, true);
  },
});

const PUBLIC_JOB_FIELDS =
  "title department description skills experience salary location type deadline createdAt";

router.get("/jobs", async (req, res) => {
  try {
    const { search = "", location = "", type = "", department = "" } = req.query;
    const filter = { status: "open" };

    if (search.trim()) {
      const rx = new RegExp(escapeRegex(search.trim()), "i");
      filter.$or = [
        { title: rx },
        { description: rx },
        { department: rx },
        { skills: { $in: [rx] } },
      ];
    }
    if (location.trim()) {
      filter.location = new RegExp(escapeRegex(location.trim()), "i");
    }
    if (type) filter.type = type;
    if (department.trim()) {
      filter.department = new RegExp(escapeRegex(department.trim()), "i");
    }

    const jobs = await Job.find(filter)
      .select(PUBLIC_JOB_FIELDS)
      .sort({ createdAt: -1 })
      .lean();

    res.json(jobs);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get("/jobs/:id", async (req, res) => {
  try {
    const job = await Job.findOne({ _id: req.params.id, status: "open" })
      .select(PUBLIC_JOB_FIELDS)
      .lean();
    if (!job) {
      return res.status(404).json({ message: "Open position not found" });
    }
    res.json(job);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.post(
  "/apply",
  (req, res, next) => {
    careerUpload.single("resume")(req, res, (err) => {
      if (err) {
        return res.status(400).json({ message: err.message || "Invalid file" });
      }
      next();
    });
  },
  async (req, res) => {
    try {
      const {
        jobId,
        name = "",
        email = "",
        phone = "",
        coverLetter = "",
      } = req.body;

      if (!jobId || !name.trim() || !email.trim()) {
        return res
          .status(400)
          .json({ message: "Job, full name, and email are required." });
      }

      const job = await Job.findOne({ _id: jobId, status: "open" }).lean();
      if (!job) {
        return res
          .status(404)
          .json({ message: "This position is no longer accepting applications." });
      }

      const cleanEmail = email.trim().toLowerCase();
      let candidate = await User.findOne({
        email: new RegExp("^" + escapeRegex(cleanEmail) + "$", "i"),
      });

      if (!candidate) {
        const tempPass = crypto.randomBytes(16).toString("hex");
        const hash = await bcrypt.hash(tempPass, 10);
        candidate = await User.create({
          name: name.trim(),
          email: cleanEmail,
          phone: phone.trim(),
          password: hash,
          role: "candidate",
        });
      } else if (phone.trim() && !candidate.phone) {
        candidate.phone = phone.trim();
        await candidate.save();
      }

      const existingApp = await Application.findOne({
        candidate: candidate._id,
        job: job._id,
      });
      if (existingApp) {
        return res.status(409).json({
          message: "You have already applied to this position with this email.",
          applicationId: existingApp._id,
        });
      }

      const application = await Application.create({
        candidate: candidate._id,
        job: job._id,
        company: job.company || undefined,
        coverLetter: coverLetter.trim(),
        stageHistory: [
          {
            from: null,
            to: "Applied",
            changedBy: candidate._id,
            changedByName: candidate.name,
            note: "Submitted via Public Career Portal",
          },
        ],
      });

      if (req.file) {
        if (!fs.existsSync("private_uploads")) {
          fs.mkdirSync("private_uploads", { recursive: true });
        }
        const safeName = `${Date.now()}-${req.file.originalname.replace(
          /\s+/g,
          "-"
        )}`;
        fs.writeFileSync(path.join("private_uploads", safeName), req.file.buffer);

        await Document.create({
          owner: candidate._id,
          company: job.company || undefined,
          uploadedBy: candidate._id,
          title: `${candidate.name} — Resume (${job.title})`,
          category: "resume",
          filename: safeName,
          originalName: req.file.originalname,
          mimetype: req.file.mimetype,
          size: req.file.size,
          application: application._id,
        });
      }

      notifyStaff({
        company: job.company,
        category: "application",
        title: `Career Portal application: ${candidate.name}`,
        description: `${job.title} · Applied`,
        link: "/applications",
      }).catch(() => {});

      queueCandidateEmail({
        templateKey: "application_confirmation",
        recipientEmail: candidate.email,
        recipientName: candidate.name,
        vars: { jobTitle: job.title, status: "Applied" },
        applicationId: application._id,
        candidateId: candidate._id,
        company: job.company,
      }).catch(() => {});

      res.status(201).json({
        message: "Application submitted successfully",
        trackingId: application._id,
        jobTitle: job.title,
        status: application.status,
      });
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);

router.get("/track", async (req, res) => {
  try {
    const email = (req.query.email || "").trim().toLowerCase();
    if (!email) {
      return res
        .status(400)
        .json({ message: "Enter the email address used during application." });
    }

    const candidate = await User.findOne({
      email: new RegExp("^" + escapeRegex(email) + "$", "i"),
      role: "candidate",
    })
      .select("_id name")
      .lean();

    if (!candidate) {
      return res.json([]);
    }

    // Strictly return only non-confidential status fields
    const apps = await Application.find({ candidate: candidate._id })
      .populate("job", "title location type")
      .select("job status appliedAt updatedAt")
      .sort({ createdAt: -1 })
      .lean();

    res.json(
      apps.map((a) => ({
        _id: a._id,
        jobTitle: a.job?.title || "Position",
        location: a.job?.location || "Remote",
        type: a.job?.type || "Full-time",
        status: a.status,
        appliedAt: a.appliedAt || a.createdAt,
        updatedAt: a.updatedAt,
      }))
    );
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
