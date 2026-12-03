import { Router } from "express";
import fs from "fs";
import path from "path";
import multer from "multer";
import { Document } from "../models/Document.js";
import { Application } from "../models/Application.js";
import { auth, isStaffRole } from "../middleware/auth.js";
import { getTenantFilter } from "../services/tenantMigration.js";

const router = Router();

const PRIVATE_DIR = path.resolve("private_uploads");
const LEGACY_UPLOADS_DIR = path.resolve("uploads");

if (!fs.existsSync(PRIVATE_DIR)) {
  fs.mkdirSync(PRIVATE_DIR, { recursive: true });
}

const docUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const lower = (file.originalname || "").toLowerCase();
    const allowed = [".pdf", ".doc", ".docx", ".png", ".jpg", ".jpeg"];
    if (!allowed.some((ext) => lower.endsWith(ext))) {
      return cb(
        new Error(
          "Unsupported file type. Allowed: PDF, DOC, DOCX, PNG, JPG (max 5 MB)."
        )
      );
    }
    cb(null, true);
  },
});

function resolveSafeFile(baseDir, unsafeName) {
  const safeName = path.basename(String(unsafeName || ""));
  if (!safeName || safeName === "." || safeName === "..") return null;
  const fullPath = path.resolve(baseDir, safeName);
  if (!fullPath.startsWith(baseDir + path.sep)) return null;
  return fullPath;
}

async function canStaffAccessDocument(user, doc) {
  if (user.role === "super_admin") return true;
  if (doc.company && user.company && String(doc.company) === String(user.company)) {
    return true;
  }
  // If candidate uploaded a profile resume before applying, allow staff in companies where the candidate applied
  if (doc.category === "resume" && user.company) {
    const hasApp = await Application.exists({
      candidate: doc.owner,
      company: user.company,
    });
    if (hasApp) return true;
  }
  return false;
}

router.get("/", auth, async (req, res) => {
  try {
    const staff = isStaffRole(req.user.role);
    const { category = "", owner = "" } = req.query;
    const filter = staff
      ? { ...getTenantFilter(req.user) }
      : { owner: req.user.id };
    if (category) filter.category = category;
    if (staff && owner) filter.owner = owner;

    const docs = await Document.find(filter)
      .populate("owner", "name email")
      .populate("uploadedBy", "name")
      .sort({ createdAt: -1 })
      .lean();

    res.json(docs);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.post(
  "/",
  auth,
  (req, res, next) => {
    docUpload.single("file")(req, res, (err) => {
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
          .json({ message: "Please select a file to upload." });
      }
      const staff = isStaffRole(req.user.role);
      const { title, category = "candidate_doc", ownerId, applicationId } =
        req.body;
      const targetOwner = staff && ownerId ? ownerId : req.user.id;

      const baseOriginal = path.basename(req.file.originalname || "file");
      const safeName = `${Date.now()}-${baseOriginal.replace(/[^a-zA-Z0-9._-]/g, "-")}`;
      const destPath = resolveSafeFile(PRIVATE_DIR, safeName);
      if (!destPath) {
        return res.status(400).json({ message: "Invalid filename." });
      }

      fs.writeFileSync(destPath, req.file.buffer);

      const doc = await Document.create({
        owner: targetOwner,
        company: req.user.company || undefined,
        uploadedBy: req.user.id,
        title: title?.trim() || baseOriginal,
        category,
        filename: safeName,
        originalName: baseOriginal,
        mimetype: req.file.mimetype,
        size: req.file.size,
        application: applicationId || undefined,
      });

      const populated = await Document.findById(doc._id)
        .populate("owner", "name email")
        .populate("uploadedBy", "name")
        .lean();

      res.status(201).json(populated);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);

router.get("/:id/download", auth, async (req, res) => {
  try {
    const doc = await Document.findById(req.params.id).lean();
    if (!doc) {
      return res.status(404).json({ message: "Document not found" });
    }

    const staff = isStaffRole(req.user.role);
    const isOwner = String(doc.owner) === String(req.user.id);
    const allowedStaff = staff && (await canStaffAccessDocument(req.user, doc));

    if (!isOwner && !allowedStaff) {
      return res.status(403).json({ message: "Access denied" });
    }

    let filePath = resolveSafeFile(PRIVATE_DIR, doc.filename);
    if (!filePath || !fs.existsSync(filePath)) {
      const legacyPath = resolveSafeFile(LEGACY_UPLOADS_DIR, doc.filename);
      if (legacyPath && fs.existsSync(legacyPath)) {
        filePath = legacyPath;
      } else {
        return res.status(404).json({ message: "Document file unavailable" });
      }
    }

    const disposition = req.query.inline === "true" ? "inline" : "attachment";
    res.setHeader(
      "Content-Type",
      doc.mimetype || "application/octet-stream"
    );
    res.setHeader(
      "Content-Disposition",
      `${disposition}; filename="${encodeURIComponent(
        doc.originalName || path.basename(doc.filename)
      )}"`
    );
    fs.createReadStream(filePath).pipe(res);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.delete("/:id", auth, async (req, res) => {
  try {
    const doc = await Document.findById(req.params.id);
    if (!doc) {
      return res.status(404).json({ message: "Document not found" });
    }

    const staff = isStaffRole(req.user.role);
    const isOwner = String(doc.owner) === String(req.user.id);
    const allowedStaff = staff && (await canStaffAccessDocument(req.user, doc));

    if (!isOwner && !allowedStaff) {
      return res.status(403).json({ message: "Access denied" });
    }

    const filePath = resolveSafeFile(PRIVATE_DIR, doc.filename);
    if (filePath && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
    await doc.deleteOne();
    res.json({ message: "Document deleted" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
