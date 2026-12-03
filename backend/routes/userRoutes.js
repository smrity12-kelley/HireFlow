import { Router } from "express";
import fs from "fs";
import path from "path";
import bcrypt from "bcryptjs";
import multer from "multer";
import { User } from "../models/User.js";
import { Document } from "../models/Document.js";
import { auth } from "../middleware/auth.js";
import { recordAudit } from "../services/auditService.js";

const router = Router();
const PRIVATE_DIR = path.resolve("private_uploads");

const resumeUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const lower = (file.originalname || "").toLowerCase();
    const allowed = [".pdf", ".doc", ".docx"];
    if (!allowed.some((ext) => lower.endsWith(ext))) {
      return cb(
        new Error("Only PDF, DOC, and DOCX files up to 5 MB are allowed.")
      );
    }
    cb(null, true);
  },
});

router.get("/me", auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("-password");
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    res.json(user);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.put("/me", auth, async (req, res) => {
  try {
    const allowedFields = [
      "name",
      "phone",
      "skills",
      "education",
      "experience",
    ];
    const data = {};

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        data[field] = req.body[field];
      }
    });

    if (typeof data.skills === "string") {
      data.skills = data.skills
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    }

    const user = await User.findByIdAndUpdate(req.user.id, data, {
      new: true,
    }).select("-password");

    res.json(user);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.put("/me/password", auth, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res
        .status(400)
        .json({ message: "Current password and new password are required" });
    }
    if (newPassword.length < 6) {
      return res
        .status(400)
        .json({ message: "New password must be at least 6 characters" });
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const valid = await bcrypt.compare(currentPassword, user.password);
    if (!valid) {
      return res
        .status(400)
        .json({ message: "Current password is incorrect" });
    }

    user.password = await bcrypt.hash(newPassword, 10);
    await user.save();

    await recordAudit({
      req,
      action: "security.password_change",
      targetType: "User",
      targetId: user._id,
      details: "User updated account password",
    });

    res.json({ message: "Password updated successfully" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.post(
  "/resume",
  auth,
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
        return res.status(400).json({ message: "Resume file required" });
      }

      if (!fs.existsSync(PRIVATE_DIR)) {
        fs.mkdirSync(PRIVATE_DIR, { recursive: true });
      }
      const baseOriginal = path.basename(req.file.originalname || "resume.pdf");
      const safeName = `${Date.now()}-${baseOriginal.replace(/[^a-zA-Z0-9._-]/g, "-")}`;
      const destPath = path.resolve(PRIVATE_DIR, safeName);
      if (!destPath.startsWith(PRIVATE_DIR + path.sep)) {
        return res.status(400).json({ message: "Invalid filename" });
      }

      fs.writeFileSync(destPath, req.file.buffer);

      const doc = await Document.create({
        owner: req.user.id,
        company: req.user.company || undefined,
        uploadedBy: req.user.id,
        title: `Resume — ${baseOriginal}`,
        category: "resume",
        filename: safeName,
        originalName: baseOriginal,
        mimetype: req.file.mimetype,
        size: req.file.size,
      });

      const protectedUrl = `/api/documents/${doc._id}/download`;
      const user = await User.findByIdAndUpdate(
        req.user.id,
        { resume: protectedUrl },
        { new: true }
      ).select("-password");

      res.json({
        message: "Resume uploaded securely",
        resume: user.resume,
        documentId: doc._id,
      });
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);

export default router;
