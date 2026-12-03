import { Router } from "express";
import fs from "fs";
import path from "path";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import multer from "multer";
import { User } from "../models/User.js";
import { Job } from "../models/Job.js";
import { Application } from "../models/Application.js";
import { Document } from "../models/Document.js";
import { InterviewKit } from "../models/InterviewKit.js";
import { allow, auth, escapeRegex } from "../middleware/auth.js";
import {
  extractTextFromResume,
  parseResumeText,
} from "../services/resumeParserService.js";
import { scoreCandidateForJob } from "../services/matchingService.js";
import {
  generateInterviewQuestions,
  generateJobDescription,
} from "../services/generatorService.js";
import { handleAssistantQuery } from "../services/assistantService.js";
import {
  getTenantCandidateFilter,
  getTenantFilter,
} from "../services/tenantMigration.js";

const router = Router();
const PRIVATE_DIR = path.resolve("private_uploads");

const resumeUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const lower = (file.originalname || "").toLowerCase();
    const okExt = lower.endsWith(".pdf") || lower.endsWith(".docx");
    const okMime = [
      "application/pdf",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/octet-stream",
    ].includes(file.mimetype);
    if (!okExt || !okMime) {
      return cb(new Error("Only PDF and DOCX files up to 5 MB are supported."));
    }
    cb(null, true);
  },
});

router.post(
  "/parse-resume",
  auth,
  allow("admin", "hr"),
  (req, res, next) => {
    resumeUpload.single("resume")(req, res, (err) => {
      if (err) {
        return res.status(400).json({ message: err.message || "Invalid file" });
      }
      next();
    });
  },
  async (req, res) => {
    try {
      if (!req.file) {
        return res
          .status(400)
          .json({ message: "Please attach a PDF or DOCX resume file." });
      }

      const rawText = await extractTextFromResume(
        req.file.buffer,
        req.file.originalname,
        req.file.mimetype
      );

      if (!rawText || rawText.length < 15) {
        return res.status(400).json({
          message:
            "Could not extract readable text from this file. Ensure it is a text-based PDF or DOCX.",
        });
      }

      if (!fs.existsSync(PRIVATE_DIR)) {
        fs.mkdirSync(PRIVATE_DIR, { recursive: true });
      }
      const baseOriginal = path.basename(req.file.originalname || "resume.pdf");
      const safeName = `${Date.now()}-${baseOriginal.replace(/[^a-zA-Z0-9._-]/g, "-")}`;
      const destPath = path.resolve(PRIVATE_DIR, safeName);
      if (!destPath.startsWith(PRIVATE_DIR + path.sep)) {
        return res.status(400).json({ message: "Invalid filename." });
      }
      fs.writeFileSync(destPath, req.file.buffer);

      const doc = await Document.create({
        owner: req.user.id,
        company: req.user.company || undefined,
        uploadedBy: req.user.id,
        title: `Parsed Resume — ${baseOriginal}`,
        category: "resume",
        filename: safeName,
        originalName: baseOriginal,
        mimetype: req.file.mimetype,
        size: req.file.size,
      });

      const fileUrl = `/api/documents/${doc._id}/download`;
      const extracted = await parseResumeText(rawText);

      // Duplicate candidate detection scoped strictly to this tenant's candidates
      const tenantCandidateFilter = await getTenantCandidateFilter(req.user);
      const dupOr = [];
      if (extracted.email) {
        dupOr.push({
          email: new RegExp("^" + escapeRegex(extracted.email.trim()) + "$", "i"),
        });
      }
      const phoneDigits = (extracted.phone || "").replace(/\D/g, "");
      if (phoneDigits.length >= 10) {
        const last10 = phoneDigits.slice(-10);
        dupOr.push({ phone: new RegExp(escapeRegex(last10) + "$") });
      }

      const duplicates = dupOr.length
        ? await User.find({
            $and: [tenantCandidateFilter, { $or: dupOr }],
          })
            .select("name email phone resume")
            .lean()
        : [];

      res.json({
        fileUrl,
        documentId: doc._id,
        originalName: baseOriginal,
        rawTextPreview: rawText.slice(0, 2500),
        extracted,
        duplicates,
      });
    } catch (error) {
      res.status(400).json({ message: error.message });
    }
  }
);

router.post(
  "/candidates/save",
  auth,
  allow("admin", "hr"),
  async (req, res) => {
    try {
      const {
        updateExistingId,
        documentId,
        name,
        email,
        phone,
        skills,
        education,
        experience,
        companies,
        projects,
        certifications,
        resume,
        parsedResumeText,
      } = req.body;

      if (!name?.trim() || !email?.trim()) {
        return res
          .status(400)
          .json({ message: "Candidate name and email are required." });
      }

      const cleanList = (val) =>
        Array.isArray(val)
          ? val.map((x) => String(x).trim()).filter(Boolean)
          : String(val || "")
              .split(",")
              .map((x) => x.trim())
              .filter(Boolean);

      const cleanLines = (val) =>
        Array.isArray(val)
          ? val.map((x) => String(x).trim()).filter(Boolean)
          : String(val || "")
              .split(/\r?\n/)
              .map((x) => x.trim())
              .filter(Boolean);

      const profileData = {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phone: phone?.trim() || "",
        skills: cleanList(skills),
        education: education?.trim() || "",
        experience: experience?.trim() || "",
        companies: cleanList(companies),
        projects: cleanLines(projects),
        certifications: cleanList(certifications),
        resume: resume || undefined,
        parsedResumeText: parsedResumeText || undefined,
      };

      if (updateExistingId) {
        const tenantCandidateFilter = await getTenantCandidateFilter(req.user);
        const updated = await User.findOneAndUpdate(
          { $and: [{ _id: updateExistingId }, tenantCandidateFilter] },
          profileData,
          { new: true }
        ).select("-password");
        if (!updated) {
          return res.status(404).json({ message: "Candidate not found" });
        }
        if (documentId) {
          await Document.findOneAndUpdate(
            { _id: documentId, ...getTenantFilter(req.user) },
            { owner: updated._id }
          );
        }
        return res.json({ candidate: updated, updated: true });
      }

      const existing = await User.findOne({
        email: new RegExp("^" + escapeRegex(profileData.email) + "$", "i"),
      });
      if (existing) {
        return res.status(409).json({
          message:
            "A user with this email already exists. Choose update existing candidate instead.",
          existingId: existing._id,
        });
      }

      const tempPass = crypto.randomBytes(16).toString("hex");
      const hash = await bcrypt.hash(tempPass, 10);

      const created = await User.create({
        ...profileData,
        password: hash,
        role: "candidate",
        createdByCompany: req.user.company || undefined,
      });

      if (documentId) {
        await Document.findOneAndUpdate(
          { _id: documentId, ...getTenantFilter(req.user) },
          { owner: created._id }
        );
      }

      const safe = await User.findById(created._id).select("-password").lean();
      res.status(201).json({ candidate: safe, updated: false });
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);

router.get(
  "/match/job/:jobId",
  auth,
  allow("admin", "hr"),
  async (req, res) => {
    try {
      const { minScore = "0", onlyApplicants = "false" } = req.query;
      const min = Math.max(0, Math.min(100, Number(minScore) || 0));
      const tenantFilter = getTenantFilter(req.user);

      const job = await Job.findOne({
        _id: req.params.jobId,
        ...tenantFilter,
      }).lean();
      if (!job) {
        return res.status(404).json({ message: "Job not found" });
      }

      const jobApps = await Application.find({
        job: job._id,
        ...tenantFilter,
      })
        .select("candidate status _id")
        .lean();
      const appByCandidate = new Map(
        jobApps.map((a) => [String(a.candidate), a])
      );

      let candidateFilter = await getTenantCandidateFilter(req.user);
      if (onlyApplicants === "true") {
        candidateFilter = {
          role: "candidate",
          _id: { $in: jobApps.map((a) => a.candidate) },
        };
      }

      const candidates = await User.find(candidateFilter)
        .select(
          "name email phone skills education experience companies projects certifications resume"
        )
        .lean();

      const matches = candidates
        .map((cand) => {
          const result = scoreCandidateForJob(cand, job);
          const existingApp = appByCandidate.get(String(cand._id));
          return {
            candidate: cand,
            applicationId: existingApp?._id || null,
            applicationStatus: existingApp?.status || null,
            ...result,
          };
        })
        .filter((m) => m.score >= min)
        .sort((a, b) => b.score - a.score);

      res.json({
        job,
        totalEvaluated: candidates.length,
        matches,
      });
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);

router.post("/match", auth, allow("admin", "hr"), async (req, res) => {
  try {
    const { candidateId, jobId } = req.body;
    const tenantFilter = getTenantFilter(req.user);
    const tenantCandidateFilter = await getTenantCandidateFilter(req.user);

    const [candidate, job] = await Promise.all([
      User.findOne({ $and: [{ _id: candidateId }, tenantCandidateFilter] })
        .select("-password")
        .lean(),
      Job.findOne({ _id: jobId, ...tenantFilter }).lean(),
    ]);

    if (!candidate || !job) {
      return res
        .status(404)
        .json({ message: "Candidate or Job not found" });
    }

    res.json({
      candidate,
      job,
      ...scoreCandidateForJob(candidate, job),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.post(
  "/generate-jd",
  auth,
  allow("admin", "hr"),
  async (req, res) => {
    try {
      const { title, department, experienceLevel, skills, type, location } =
        req.body;

      if (!title?.trim()) {
        return res
          .status(400)
          .json({ message: "Job title is required to generate a description." });
      }

      const generated = await generateJobDescription({
        title: title.trim(),
        department,
        experienceLevel,
        skills,
        type,
        location,
      });

      res.json(generated);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);

router.post(
  "/generate-questions",
  auth,
  allow("admin", "hr"),
  async (req, res) => {
    try {
      const { role, experienceLevel, skills, round } = req.body;
      if (!role?.trim()) {
        return res
          .status(400)
          .json({ message: "Job role is required to generate questions." });
      }

      const generated = await generateInterviewQuestions({
        role: role.trim(),
        experienceLevel,
        skills,
        round,
      });

      res.json(generated);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);

router.get("/question-kits", auth, allow("admin", "hr"), async (req, res) => {
  try {
    const kits = await InterviewKit.find(getTenantFilter(req.user))
      .populate("job", "title")
      .populate("createdBy", "name")
      .sort({ createdAt: -1 })
      .lean();
    res.json(kits);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.post("/question-kits", auth, allow("admin", "hr"), async (req, res) => {
  try {
    const { title, role } = req.body;
    if (!title?.trim() || !role?.trim()) {
      return res
        .status(400)
        .json({ message: "Kit title and role are required." });
    }
    const kit = await InterviewKit.create({
      ...req.body,
      title: title.trim(),
      role: role.trim(),
      company: req.user.company || undefined,
      createdBy: req.user.id,
    });
    res.status(201).json(kit);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.put(
  "/question-kits/:id",
  auth,
  allow("admin", "hr"),
  async (req, res) => {
    try {
      const kit = await InterviewKit.findOneAndUpdate(
        { _id: req.params.id, ...getTenantFilter(req.user) },
        req.body,
        { new: true }
      );
      if (!kit) {
        return res.status(404).json({ message: "Question kit not found" });
      }
      res.json(kit);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);

router.delete(
  "/question-kits/:id",
  auth,
  allow("admin", "hr"),
  async (req, res) => {
    try {
      const deleted = await InterviewKit.findOneAndDelete({
        _id: req.params.id,
        ...getTenantFilter(req.user),
      });
      if (!deleted) {
        return res.status(404).json({ message: "Question kit not found" });
      }
      res.json({ message: "Question kit deleted" });
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);

router.post("/assistant", auth, allow("admin", "hr"), async (req, res) => {
  try {
    const { question } = req.body;
    if (!question?.trim()) {
      return res
        .status(400)
        .json({ message: "Please enter a recruitment question." });
    }
    const result = await handleAssistantQuery(question, req.user);
    res.json(result);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

export default router;
