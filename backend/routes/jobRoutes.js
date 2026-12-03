import { Router } from "express";
import { Job } from "../models/Job.js";
import { Company } from "../models/Company.js";
import { Application } from "../models/Application.js";
import {
  allow,
  auth,
  escapeRegex,
  isStaffRole,
  optionalAuth,
  requirePermission,
} from "../middleware/auth.js";
import { recordAudit } from "../services/auditService.js";
import {
  ensureDefaultWorkspaceAndMigrate,
  getTenantFilter,
} from "../services/tenantMigration.js";

const router = Router();

router.get("/", optionalAuth, async (req, res) => {
  try {
    const {
      search = "",
      location = "",
      type = "",
      status = "open",
      includeCounts = "false",
      page,
      limit,
    } = req.query;

    const filter = {};
    const isStaff = req.user && isStaffRole(req.user.role);

    if (isStaff) {
      Object.assign(filter, getTenantFilter(req.user));
    }

    if (status === "all" && isStaff) {
      // No status filter within tenant
    } else if (status && status !== "all") {
      filter.status = isStaff ? status : "open";
    } else {
      filter.status = "open";
    }

    if (search.trim()) {
      const rx = new RegExp(escapeRegex(search.trim()), "i");
      filter.$or = [
        { title: rx },
        { description: rx },
        { skills: { $in: [rx] } },
      ];
    }

    if (location.trim()) {
      filter.location = new RegExp(escapeRegex(location.trim()), "i");
    }

    if (type) {
      filter.type = type;
    }

    const total = await Job.countDocuments(filter);
    let query = Job.find(filter)
      .populate("createdBy", "name")
      .sort({ createdAt: -1 });

    const usePagination = page !== undefined;
    const pageNum = Math.max(1, parseInt(page || "1", 10));
    const limitNum = Math.min(50, Math.max(1, parseInt(limit || "10", 10)));

    if (usePagination) {
      query = query.skip((pageNum - 1) * limitNum).limit(limitNum);
    }

    let jobs = await query.lean();

    if (includeCounts === "true" && jobs.length) {
      const jobIds = jobs.map((j) => j._id);
      const counts = await Application.aggregate([
        { $match: { job: { $in: jobIds } } },
        { $group: { _id: "$job", count: { $sum: 1 } } },
      ]);
      const countMap = new Map(counts.map((c) => [String(c._id), c.count]));
      jobs = jobs.map((j) => ({
        ...j,
        applicantCount: countMap.get(String(j._id)) || 0,
      }));
    }

    if (usePagination) {
      return res.json({
        items: jobs,
        total,
        page: pageNum,
        totalPages: Math.max(1, Math.ceil(total / limitNum)),
      });
    }

    res.json(jobs);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get("/:id", optionalAuth, async (req, res) => {
  try {
    const job = await Job.findById(req.params.id)
      .populate("createdBy", "name email")
      .lean();

    if (!job) {
      return res.status(404).json({ message: "Job not found" });
    }

    const applicantCount = await Application.countDocuments({ job: job._id });
    let myApplication = null;

    if (req.user && req.user.role === "candidate") {
      myApplication = await Application.findOne({
        job: job._id,
        candidate: req.user.id,
      }).lean();
    }

    res.json({
      ...job,
      applicantCount,
      myApplication,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.post("/", auth, requirePermission("manage_jobs"), async (req, res) => {
  try {
    const companyId =
      req.user.company || (await ensureDefaultWorkspaceAndMigrate())._id;

    const company = await Company.findById(companyId).lean();
    const jobCount = await Job.countDocuments({ company: companyId });
    if (company?.limits?.maxJobs && jobCount >= company.limits.maxJobs) {
      return res.status(403).json({
        message: `Job limit (${company.limits.maxJobs}) reached for the ${company.plan} plan. Upgrade in Enterprise Settings.`,
      });
    }

    const data = {
      ...req.body,
      company: companyId,
      createdBy: req.user.id,
    };

    if (!data.title?.trim() || !data.description?.trim()) {
      return res
        .status(400)
        .json({ message: "Job title and description are required" });
    }

    if (typeof data.skills === "string") {
      data.skills = data.skills
        .split(",")
        .map((skill) => skill.trim())
        .filter(Boolean);
    }

    const job = await Job.create(data);
    await recordAudit({
      req,
      company: companyId,
      action: "job.create",
      targetType: "Job",
      targetId: job._id,
      details: `Created job "${job.title}" (${job.status})`,
    });

    res.status(201).json(job);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.put(
  "/:id",
  auth,
  requirePermission("manage_jobs"),
  async (req, res) => {
    try {
      const data = { ...req.body };

      if (typeof data.skills === "string") {
        data.skills = data.skills
          .split(",")
          .map((skill) => skill.trim())
          .filter(Boolean);
      }

      const job = await Job.findOneAndUpdate(
        { _id: req.params.id, ...getTenantFilter(req.user) },
        data,
        { new: true }
      );

      if (!job) {
        return res.status(404).json({ message: "Job not found" });
      }

      await recordAudit({
        req,
        company: job.company,
        action: "job.update",
        targetType: "Job",
        targetId: job._id,
        details: `Updated job "${job.title}" (${job.status})`,
      });

      res.json(job);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);

router.delete(
  "/:id",
  auth,
  allow("admin", "hr"),
  requirePermission("manage_jobs"),
  async (req, res) => {
    try {
      const deleted = await Job.findOneAndDelete({
        _id: req.params.id,
        ...getTenantFilter(req.user),
      });
      if (!deleted) {
        return res.status(404).json({ message: "Job not found" });
      }

      await recordAudit({
        req,
        company: deleted.company,
        action: "job.delete",
        targetType: "Job",
        targetId: deleted._id,
        details: `Deleted job "${deleted.title}"`,
      });

      res.json({ message: "Job deleted" });
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);

export default router;
