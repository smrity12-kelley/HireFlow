import { Router } from "express";
import mongoose from "mongoose";
import { User } from "../models/User.js";
import { Job } from "../models/Job.js";
import { APPLICATION_STATUSES, Application } from "../models/Application.js";
import { Interview } from "../models/Interview.js";
import { allow, auth } from "../middleware/auth.js";
import {
  getTenantCandidateFilter,
  getTenantFilter,
  getTenantObjectIdFilter,
} from "../services/tenantMigration.js";

const router = Router();

function getLastMonthsLabels(count = 6) {
  const months = [];
  const now = new Date();
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const label = d.toLocaleString("en-US", { month: "short" });
    months.push({ key, label, applications: 0, interviews: 0 });
  }
  return months;
}

router.get("/dashboard", auth, allow("admin", "hr"), async (req, res) => {
  try {
    const tenantFilter = getTenantFilter(req.user);
    const aggTenantFilter = getTenantObjectIdFilter(req.user);
    const candidateFilter = await getTenantCandidateFilter(req.user);

    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
    sixMonthsAgo.setDate(1);
    sixMonthsAgo.setHours(0, 0, 0, 0);

    const [
      jobs,
      openJobs,
      candidates,
      applications,
      shortlisted,
      hired,
      interviews,
      totalInterviews,
      statusAgg,
      appMonthlyAgg,
      ivMonthlyAgg,
      recentApplications,
      upcomingInterviews,
      recentJobs,
    ] = await Promise.all([
      Job.countDocuments(tenantFilter),
      Job.countDocuments({ ...tenantFilter, status: "open" }),
      User.countDocuments(candidateFilter),
      Application.countDocuments(tenantFilter),
      Application.countDocuments({ ...tenantFilter, status: "Shortlisted" }),
      Application.countDocuments({ ...tenantFilter, status: "Hired" }),
      Interview.countDocuments({ ...tenantFilter, result: "Pending" }),
      Interview.countDocuments(tenantFilter),
      Application.aggregate([
        { $match: aggTenantFilter },
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
      Application.aggregate([
        { $match: { ...aggTenantFilter, createdAt: { $gte: sixMonthsAgo } } },
        {
          $group: {
            _id: {
              y: { $year: "$createdAt" },
              m: { $month: "$createdAt" },
            },
            count: { $sum: 1 },
          },
        },
      ]),
      Interview.aggregate([
        { $match: { ...aggTenantFilter, createdAt: { $gte: sixMonthsAgo } } },
        {
          $group: {
            _id: {
              y: { $year: "$createdAt" },
              m: { $month: "$createdAt" },
            },
            count: { $sum: 1 },
          },
        },
      ]),
      Application.find(tenantFilter)
        .populate("candidate", "name email")
        .populate("job", "title location")
        .sort({ createdAt: -1 })
        .limit(6)
        .lean(),
      Interview.find({ ...tenantFilter, result: "Pending" })
        .populate({
          path: "application",
          populate: [
            { path: "candidate", select: "name email" },
            { path: "job", select: "title" },
          ],
        })
        .sort({ date: 1, time: 1 })
        .limit(5)
        .lean(),
      Job.find(tenantFilter).sort({ createdAt: -1 }).limit(4).lean(),
    ]);

    const statusMap = new Map(statusAgg.map((s) => [s._id, s.count]));
    const pipelineBreakdown = APPLICATION_STATUSES.map((status) => ({
      status,
      count: statusMap.get(status) || 0,
    }));

    const monthlyTrend = getLastMonthsLabels(6);
    const trendMap = new Map(monthlyTrend.map((m) => [m.key, m]));
    appMonthlyAgg.forEach((row) => {
      const k = `${row._id.y}-${String(row._id.m).padStart(2, "0")}`;
      if (trendMap.has(k)) trendMap.get(k).applications = row.count;
    });
    ivMonthlyAgg.forEach((row) => {
      const k = `${row._id.y}-${String(row._id.m).padStart(2, "0")}`;
      if (trendMap.has(k)) trendMap.get(k).interviews = row.count;
    });

    const recentActivities = [
      ...recentApplications.map((a) => ({
        id: `app-${a._id}`,
        type: "application",
        title: `${a.candidate?.name || "Candidate"} applied for ${a.job?.title || "a role"}`,
        meta: `Status: ${a.status}`,
        timestamp: a.createdAt,
      })),
      ...upcomingInterviews.map((iv) => ({
        id: `iv-${iv._id}`,
        type: "interview",
        title: `Interview scheduled with ${iv.application?.candidate?.name || "Candidate"}`,
        meta: `${iv.application?.job?.title || "Position"} · ${iv.date} at ${iv.time}`,
        timestamp: iv.createdAt,
      })),
      ...recentJobs.map((j) => ({
        id: `job-${j._id}`,
        type: "job",
        title: `Role published: ${j.title}`,
        meta: `${j.location || "Remote"} · ${j.type}`,
        timestamp: j.createdAt,
      })),
    ]
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      .slice(0, 8);

    res.json({
      jobs,
      openJobs,
      candidates,
      applications,
      shortlisted,
      hired,
      interviews,
      totalInterviews,
      pipelineBreakdown,
      monthlyTrend,
      recentApplications,
      upcomingInterviews,
      recentActivities,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get(
  "/dashboard/candidate",
  auth,
  allow("candidate"),
  async (req, res) => {
    try {
      const candidateId = new mongoose.Types.ObjectId(req.user.id);

      const [myApps, openJobs] = await Promise.all([
        Application.find({ candidate: candidateId })
          .populate("job", "title location type salary")
          .sort({ createdAt: -1 })
          .lean(),
        Job.countDocuments({ status: "open" }),
      ]);

      const appIds = myApps.map((a) => a._id);
      const upcomingInterviews = await Interview.find({
        application: { $in: appIds },
        result: "Pending",
      })
        .populate({
          path: "application",
          populate: { path: "job", select: "title location" },
        })
        .sort({ date: 1, time: 1 })
        .limit(5)
        .lean();

      const statusCounts = {};
      APPLICATION_STATUSES.forEach((s) => (statusCounts[s] = 0));
      myApps.forEach((a) => {
        statusCounts[a.status] = (statusCounts[a.status] || 0) + 1;
      });

      const pipelineBreakdown = APPLICATION_STATUSES.map((status) => ({
        status,
        count: statusCounts[status] || 0,
      }));

      const recentActivities = [
        ...myApps.slice(0, 5).map((a) => ({
          id: `app-${a._id}`,
          type: "application",
          title: `Applied to ${a.job?.title || "Position"}`,
          meta: `Current status: ${a.status}`,
          timestamp: a.updatedAt || a.createdAt,
        })),
        ...upcomingInterviews.map((iv) => ({
          id: `iv-${iv._id}`,
          type: "interview",
          title: `Interview for ${iv.application?.job?.title || "Position"}`,
          meta: `${iv.date} at ${iv.time} (${iv.mode})`,
          timestamp: iv.createdAt,
        })),
      ]
        .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
        .slice(0, 6);

      res.json({
        applications: myApps.length,
        interviews: upcomingInterviews.length,
        shortlisted: statusCounts["Shortlisted"] || 0,
        underReview:
          (statusCounts["Under Review"] || 0) +
          (statusCounts["Screening"] || 0),
        selectedOrHired:
          (statusCounts["Selected"] || 0) + (statusCounts["Hired"] || 0),
        openJobs,
        pipelineBreakdown,
        recentApplications: myApps.slice(0, 5),
        upcomingInterviews,
        recentActivities,
      });
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);

export default router;
