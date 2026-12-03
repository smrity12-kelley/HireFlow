import { Router } from "express";
import { User } from "../models/User.js";
import { Job } from "../models/Job.js";
import { APPLICATION_STATUSES, Application } from "../models/Application.js";
import { Interview } from "../models/Interview.js";
import { auth, requirePermission } from "../middleware/auth.js";
import {
  getTenantCandidateFilter,
  getTenantFilter,
} from "../services/tenantMigration.js";

const router = Router();

function buildAppDateFilter(from, to, jobId, tenantFilter) {
  const filter = { ...tenantFilter };
  if (jobId) filter.job = jobId;
  if (from || to) {
    filter.createdAt = {};
    if (from) filter.createdAt.$gte = new Date(from);
    if (to) {
      const end = new Date(to);
      end.setHours(23, 59, 59, 999);
      filter.createdAt.$lte = end;
    }
  }
  return filter;
}

router.get(
  "/",
  auth,
  requirePermission("view_analytics"),
  async (req, res) => {
    try {
      const { from = "", to = "", jobId = "" } = req.query;
      const tenantFilter = getTenantFilter(req.user);
      const appFilter = buildAppDateFilter(from, to, jobId, tenantFilter);
      const candidateFilter = await getTenantCandidateFilter(req.user);

      const [
        totalJobs,
        activeJobs,
        totalCandidates,
        applications,
        jobs,
        interviews,
      ] = await Promise.all([
        Job.countDocuments(tenantFilter),
        Job.countDocuments({ ...tenantFilter, status: "open" }),
        User.countDocuments(candidateFilter),
        Application.find(appFilter)
          .populate("candidate", "name email parsedResumeText")
          .populate("job", "title department status")
          .lean(),
        Job.find(tenantFilter).select("title status department createdAt").lean(),
        Interview.find(tenantFilter).lean(),
      ]);

      const appIdsSet = new Set(applications.map((a) => String(a._id)));
      const filteredInterviews =
        jobId || from || to
          ? interviews.filter((iv) => appIdsSet.has(String(iv.application)))
          : interviews;

      const countsByStatus = {};
      APPLICATION_STATUSES.forEach((s) => (countsByStatus[s] = 0));
      applications.forEach((a) => {
        countsByStatus[a.status] = (countsByStatus[a.status] || 0) + 1;
      });

      const totalApplications = applications.length;
      const shortlisted = countsByStatus["Shortlisted"] || 0;
      const selected =
        (countsByStatus["Selected"] || 0) + (countsByStatus["Hired"] || 0);
      const rejected = countsByStatus["Rejected"] || 0;
      const interviewsScheduled = filteredInterviews.filter(
        (iv) => iv.result === "Pending"
      ).length;

      const hiredApps = applications.filter((a) =>
        ["Selected", "Hired"].includes(a.status)
      );
      const avgTimeToHireDays = hiredApps.length
        ? Number(
            (
              hiredApps.reduce((sum, a) => {
                const start = new Date(a.appliedAt || a.createdAt).getTime();
                const end = new Date(a.updatedAt || a.createdAt).getTime();
                return (
                  sum + Math.max(0, (end - start) / (1000 * 60 * 60 * 24))
                );
              }, 0) / hiredApps.length
            ).toFixed(1)
          )
        : 0;

      const conversionRate = totalApplications
        ? Number(((selected / totalApplications) * 100).toFixed(1))
        : 0;

      const evaluatedInterviews = filteredInterviews.filter((iv) =>
        ["Selected", "Rejected"].includes(iv.result)
      );
      const selectedFromIv = evaluatedInterviews.filter(
        (iv) => iv.result === "Selected"
      ).length;
      const interviewToSelectionRatio = evaluatedInterviews.length
        ? Number(
            ((selectedFromIv / evaluatedInterviews.length) * 100).toFixed(1)
          )
        : 0;

      const funnel = [
        { stage: "Applied", count: totalApplications },
        {
          stage: "Screening / Review",
          count:
            (countsByStatus["Screening"] || 0) +
            (countsByStatus["Under Review"] || 0) +
            shortlisted +
            (countsByStatus["Interview"] || 0) +
            selected,
        },
        {
          stage: "Shortlisted",
          count: shortlisted + (countsByStatus["Interview"] || 0) + selected,
        },
        {
          stage: "Interview",
          count: (countsByStatus["Interview"] || 0) + selected,
        },
        { stage: "Selected / Hired", count: selected },
      ];

      let parsedCount = 0;
      let directCount = 0;
      applications.forEach((a) => {
        if (a.candidate?.parsedResumeText) parsedCount += 1;
        else directCount += 1;
      });
      const sources = [
        { source: "Candidate Career Portal", count: directCount },
        { source: "Recruiter Resume Import", count: parsedCount },
      ].filter((s) => s.count > 0 || totalApplications === 0);

      const jobPerfMap = new Map();
      jobs.forEach((j) => {
        if (jobId && String(j._id) !== String(jobId)) return;
        jobPerfMap.set(String(j._id), {
          jobId: j._id,
          title: j.title,
          status: j.status,
          applications: 0,
          shortlisted: 0,
          interviews: 0,
          selected: 0,
          rejected: 0,
        });
      });

      const ivByApp = new Map();
      filteredInterviews.forEach((iv) => {
        const k = String(iv.application);
        ivByApp.set(k, (ivByApp.get(k) || 0) + 1);
      });

      applications.forEach((a) => {
        const jid = String(a.job?._id || a.job);
        if (!jobPerfMap.has(jid)) return;
        const row = jobPerfMap.get(jid);
        row.applications += 1;
        if (a.status === "Shortlisted") row.shortlisted += 1;
        if (["Selected", "Hired"].includes(a.status)) row.selected += 1;
        if (a.status === "Rejected") row.rejected += 1;
        row.interviews += ivByApp.get(String(a._id)) || 0;
      });

      const jobPerformance = Array.from(jobPerfMap.values()).sort(
        (a, b) => b.applications - a.applications
      );

      const months = [];
      const now = new Date();
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
          2,
          "0"
        )}`;
        months.push({
          key,
          label: d.toLocaleString("en-US", { month: "short" }),
          applications: 0,
          interviews: 0,
          selected: 0,
        });
      }
      const monthMap = new Map(months.map((m) => [m.key, m]));
      applications.forEach((a) => {
        const d = new Date(a.createdAt);
        const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
          2,
          "0"
        )}`;
        if (monthMap.has(k)) {
          monthMap.get(k).applications += 1;
          if (["Selected", "Hired"].includes(a.status)) {
            monthMap.get(k).selected += 1;
          }
        }
      });
      filteredInterviews.forEach((iv) => {
        const d = new Date(iv.createdAt);
        const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
          2,
          "0"
        )}`;
        if (monthMap.has(k)) {
          monthMap.get(k).interviews += 1;
        }
      });

      res.json({
        kpis: {
          totalJobs,
          activeJobs,
          totalCandidates,
          totalApplications,
          shortlisted,
          interviewsScheduled,
          selected,
          rejected,
        },
        advanced: {
          avgTimeToHireDays,
          conversionRate,
          interviewToSelectionRatio,
        },
        funnel,
        sources,
        jobPerformance,
        monthlyTrends: months,
      });
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);

router.get(
  "/export",
  auth,
  requirePermission("view_analytics"),
  async (req, res) => {
    try {
      const { from = "", to = "", jobId = "" } = req.query;
      const filter = buildAppDateFilter(
        from,
        to,
        jobId,
        getTenantFilter(req.user)
      );

      const apps = await Application.find(filter)
        .populate("candidate", "name email phone experience education")
        .populate("job", "title location type")
        .sort({ createdAt: -1 })
        .lean();

      const csvEscape = (val = "") =>
        `"${String(val ?? "").replace(/"/g, '""')}"`;

      const headers = [
        "Candidate Name",
        "Candidate Email",
        "Job Title",
        "Location",
        "Job Type",
        "Pipeline Status",
        "Applied Date",
        "Last Updated",
      ];

      const rows = apps.map((a) => [
        csvEscape(a.candidate?.name || ""),
        csvEscape(a.candidate?.email || ""),
        csvEscape(a.job?.title || ""),
        csvEscape(a.job?.location || ""),
        csvEscape(a.job?.type || ""),
        csvEscape(a.status || ""),
        csvEscape(
          new Date(a.appliedAt || a.createdAt).toISOString().slice(0, 10)
        ),
        csvEscape(
          new Date(a.updatedAt || a.createdAt).toISOString().slice(0, 10)
        ),
      ]);

      const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join(
        "\n"
      );

      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="hireflow-analytics-${new Date()
          .toISOString()
          .slice(0, 10)}.csv"`
      );
      res.send(csv);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);

export default router;
