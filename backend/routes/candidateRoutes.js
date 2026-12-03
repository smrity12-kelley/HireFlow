import { Router } from "express";
import { User } from "../models/User.js";
import { Application } from "../models/Application.js";
import { Interview } from "../models/Interview.js";
import { auth, escapeRegex, requirePermission } from "../middleware/auth.js";
import {
  getTenantCandidateFilter,
  getTenantFilter,
} from "../services/tenantMigration.js";

const router = Router();

router.get(
  "/",
  auth,
  requirePermission("view_candidates"),
  async (req, res) => {
    try {
      const { search = "", skill = "", status = "" } = req.query;
      const tenantCandidateFilter = await getTenantCandidateFilter(req.user);
      const tenantFilter = getTenantFilter(req.user);

      const andClauses = [tenantCandidateFilter];

      if (search.trim()) {
        const rx = new RegExp(escapeRegex(search.trim()), "i");
        andClauses.push({
          $or: [
            { name: rx },
            { email: rx },
            { education: rx },
            { experience: rx },
            { skills: { $in: [rx] } },
          ],
        });
      }

      if (skill.trim()) {
        andClauses.push({
          skills: { $in: [new RegExp(escapeRegex(skill.trim()), "i")] },
        });
      }

      const candidates = await User.find(
        andClauses.length === 1 ? andClauses[0] : { $and: andClauses }
      )
        .select("-password")
        .sort({ createdAt: -1 })
        .lean();

      const candidateIds = candidates.map((c) => c._id);
      const [apps, interviews] = await Promise.all([
        Application.find({ ...tenantFilter, candidate: { $in: candidateIds } })
          .populate("job", "title")
          .sort({ createdAt: -1 })
          .lean(),
        Interview.find(tenantFilter).select("application result date").lean(),
      ]);

      const appsByCandidate = new Map();
      const appIdsByCandidate = new Map();
      apps.forEach((a) => {
        const cid = String(a.candidate);
        if (!appsByCandidate.has(cid)) appsByCandidate.set(cid, []);
        appsByCandidate.get(cid).push(a);
        if (!appIdsByCandidate.has(cid)) appIdsByCandidate.set(cid, new Set());
        appIdsByCandidate.get(cid).add(String(a._id));
      });

      let enriched = candidates.map((c) => {
        const cid = String(c._id);
        const cApps = appsByCandidate.get(cid) || [];
        const cAppIds = appIdsByCandidate.get(cid) || new Set();
        const interviewCount = interviews.filter((iv) =>
          cAppIds.has(String(iv.application))
        ).length;
        const latestApp = cApps[0] || null;
        return {
          ...c,
          applicationsCount: cApps.length,
          interviewsCount: interviewCount,
          latestStatus: latestApp ? latestApp.status : "No Applications",
          latestJob: latestApp?.job?.title || null,
        };
      });

      if (status) {
        enriched = enriched.filter((c) => c.latestStatus === status);
      }

      res.json(enriched);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);

router.get(
  "/:id",
  auth,
  requirePermission("view_candidates"),
  async (req, res) => {
    try {
      const tenantFilter = getTenantFilter(req.user);
      const tenantCandidateFilter = await getTenantCandidateFilter(req.user);

      const candidate = await User.findOne({
        $and: [{ _id: req.params.id }, tenantCandidateFilter],
      })
        .select("-password")
        .lean();

      if (!candidate) {
        return res.status(404).json({ message: "Candidate not found" });
      }

      const applications = await Application.find({
        ...tenantFilter,
        candidate: candidate._id,
      })
        .populate("job", "title location type salary status")
        .sort({ createdAt: -1 })
        .lean();

      const appIds = applications.map((a) => a._id);
      const interviews = await Interview.find({
        ...tenantFilter,
        application: { $in: appIds },
      })
        .populate({
          path: "application",
          populate: { path: "job", select: "title location" },
        })
        .sort({ date: -1, time: -1 })
        .lean();

      res.json({
        candidate,
        applications,
        interviews,
      });
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);

export default router;
