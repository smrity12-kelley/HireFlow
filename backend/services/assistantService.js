import { User } from "../models/User.js";
import { Job } from "../models/Job.js";
import { Application } from "../models/Application.js";
import { Interview } from "../models/Interview.js";
import { escapeRegex, isStaffRole } from "../middleware/auth.js";
import { scoreCandidateForJob } from "./matchingService.js";
import {
  getTenantCandidateFilter,
  getTenantFilter,
  getTenantObjectIdFilter,
} from "./tenantMigration.js";

/**
 * Validated, permission-checked, tenant-scoped recruitment assistant.
 * Never executes arbitrary AI-generated database queries.
 */
export async function handleAssistantQuery(question = "", user = {}) {
  if (!isStaffRole(user.role)) {
    throw new Error(
      "Assistant queries are restricted to authorized recruiters and admins."
    );
  }

  const tenantFilter = getTenantFilter(user);
  const aggTenantFilter = getTenantObjectIdFilter(user);
  const candidateFilter = await getTenantCandidateFilter(user);

  const q = String(question || "").trim();
  const lower = q.toLowerCase();

  // 1. Interviews scheduled this week / upcoming
  if (/interview|schedule|calendar|this week/.test(lower)) {
    const now = new Date();
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay());
    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 6);

    const fmt = (d) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
        d.getDate()
      ).padStart(2, "0")}`;

    const startStr = fmt(startOfWeek);
    const endStr = fmt(endOfWeek);

    const [weekIvs, pendingTotal] = await Promise.all([
      Interview.find({
        ...tenantFilter,
        date: { $gte: startStr, $lte: endStr },
      })
        .populate({
          path: "application",
          populate: [
            { path: "candidate", select: "name email" },
            { path: "job", select: "title" },
          ],
        })
        .sort({ date: 1, time: 1 })
        .lean(),
      Interview.countDocuments({ ...tenantFilter, result: "Pending" }),
    ]);

    return {
      intent: "interviews_schedule",
      answer: `There are ${weekIvs.length} interview(s) scheduled for this week (${startStr} to ${endStr}), and ${pendingTotal} total pending interviews across your workspace pipeline.`,
      highlights: [
        { label: "This Week", value: weekIvs.length },
        { label: "Total Pending", value: pendingTotal },
      ],
      records: weekIvs.map((iv) => ({
        id: iv._id,
        title: iv.application?.candidate?.name || "Candidate",
        subtitle: `${iv.application?.job?.title || "Position"} · ${iv.date} at ${iv.time} (${iv.mode})`,
        badge: iv.result || "Pending",
        link: "/interviews",
      })),
    };
  }

  // 2. Shortlisted candidates
  if (/shortlist/.test(lower)) {
    const apps = await Application.find({
      ...tenantFilter,
      status: "Shortlisted",
    })
      .populate("candidate", "name email skills")
      .populate("job", "title")
      .sort({ updatedAt: -1 })
      .limit(12)
      .lean();

    return {
      intent: "shortlisted_candidates",
      answer: `Found ${apps.length} shortlisted application(s) in your workspace.`,
      highlights: [{ label: "Shortlisted", value: apps.length }],
      records: apps.map((a) => ({
        id: a._id,
        title: a.candidate?.name || "Candidate",
        subtitle: `${a.job?.title || "Position"} · ${(a.candidate?.skills || []).slice(0, 4).join(", ")}`,
        badge: "Shortlisted",
        link: a.candidate?._id ? `/candidates/${a.candidate._id}` : "/applications",
      })),
    };
  }

  // 3. Jobs with most applications
  if (/most application|top job|popular job|jobs? with/.test(lower)) {
    const agg = await Application.aggregate([
      { $match: aggTenantFilter },
      { $group: { _id: "$job", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 8 },
    ]);
    const jobIds = agg.map((x) => x._id).filter(Boolean);
    const jobs = await Job.find({ _id: { $in: jobIds }, ...tenantFilter }).lean();
    const jobMap = new Map(jobs.map((j) => [String(j._id), j]));

    const records = agg
      .map((row) => {
        const j = jobMap.get(String(row._id));
        if (!j) return null;
        return {
          id: j._id,
          title: j.title,
          subtitle: `${j.location || "Remote"} · ${j.type}`,
          badge: `${row.count} applicant${row.count === 1 ? "" : "s"}`,
          link: `/jobs/${j._id}`,
        };
      })
      .filter(Boolean);

    return {
      intent: "top_jobs",
      answer: records.length
        ? `Top job by application volume is "${records[0].title}" (${records[0].badge}).`
        : "No job applications have been submitted in your workspace yet.",
      highlights: [{ label: "Ranked Roles", value: records.length }],
      records,
    };
  }

  // 4. Summarize recent recruitment activities
  if (/summar|recent activit|overview|status|pipeline/.test(lower)) {
    const [jobsOpen, totalApps, shortlisted, pendingIvs, recentApps] =
      await Promise.all([
        Job.countDocuments({ ...tenantFilter, status: "open" }),
        Application.countDocuments(tenantFilter),
        Application.countDocuments({ ...tenantFilter, status: "Shortlisted" }),
        Interview.countDocuments({ ...tenantFilter, result: "Pending" }),
        Application.find(tenantFilter)
          .populate("candidate", "name")
          .populate("job", "title")
          .sort({ updatedAt: -1 })
          .limit(6)
          .lean(),
      ]);

    return {
      intent: "activity_summary",
      answer: `Workspace summary: ${jobsOpen} open job(s), ${totalApps} total application(s), ${shortlisted} shortlisted, and ${pendingIvs} pending interview(s).`,
      highlights: [
        { label: "Open Jobs", value: jobsOpen },
        { label: "Applications", value: totalApps },
        { label: "Shortlisted", value: shortlisted },
        { label: "Pending Interviews", value: pendingIvs },
      ],
      records: recentApps.map((a) => ({
        id: a._id,
        title: `${a.candidate?.name || "Candidate"} → ${a.job?.title || "Role"}`,
        subtitle: `Current stage: ${a.status}`,
        badge: a.status,
        link: "/applications",
      })),
    };
  }

  // 5. Match candidates to a particular job
  if (/match|best fit|suitable/.test(lower)) {
    const allJobs = await Job.find(tenantFilter).sort({ createdAt: -1 }).lean();
    const targetJob =
      allJobs.find((j) => lower.includes(j.title.toLowerCase())) || allJobs[0];

    if (!targetJob) {
      return {
        intent: "job_match",
        answer: "There are no job postings in your workspace yet to match candidates against.",
        highlights: [],
        records: [],
      };
    }

    const candidates = await User.find(candidateFilter)
      .select("name email skills experience education projects certifications")
      .lean();
    const ranked = candidates
      .map((c) => ({ candidate: c, ...scoreCandidateForJob(c, targetJob) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 8);

    return {
      intent: "job_match",
      answer: `Evaluated ${candidates.length} candidate(s) for "${targetJob.title}".`,
      highlights: [
        { label: "Role", value: targetJob.title },
        { label: "Evaluated", value: candidates.length },
      ],
      records: ranked.map((m) => ({
        id: m.candidate._id,
        title: m.candidate.name,
        subtitle: m.explanation,
        badge: `${m.score}% match`,
        link: `/candidates/${m.candidate._id}`,
      })),
    };
  }

  // 6. Skill / Candidate search
  const knownSkillTerms = [
    "react.js",
    "react",
    "node.js",
    "node",
    "javascript",
    "typescript",
    "python",
    "java",
    "mongodb",
    "sql",
    "aws",
    "docker",
    "figma",
    "next.js",
    "express",
    "tailwind",
  ];
  const matchedSkill = knownSkillTerms.find((sk) => lower.includes(sk));
  const withMatch = q.match(/(?:with|in|for|skill)\s+([a-zA-Z0-9.+#-]{2,25})/i);
  const searchTerm = matchedSkill || (withMatch ? withMatch[1] : "");

  if (searchTerm) {
    const rx = new RegExp(escapeRegex(searchTerm.replace(/\.js$/i, "")), "i");
    const cands = await User.find({
      $and: [
        candidateFilter,
        {
          $or: [
            { skills: { $in: [rx] } },
            { experience: rx },
            { projects: { $in: [rx] } },
          ],
        },
      ],
    })
      .select("name email skills experience")
      .limit(12)
      .lean();

    return {
      intent: "skill_search",
      answer: cands.length
        ? `Found ${cands.length} candidate(s) matching "${searchTerm}".`
        : `No candidates found matching "${searchTerm}".`,
      highlights: [{ label: "Matches", value: cands.length }],
      records: cands.map((c) => ({
        id: c._id,
        title: c.name,
        subtitle: `${(c.skills || []).slice(0, 5).join(", ") || c.email}`,
        badge: c.experience || "Candidate",
        link: `/candidates/${c._id}`,
      })),
    };
  }

  const [totalCands, totalJobs] = await Promise.all([
    User.countDocuments(candidateFilter),
    Job.countDocuments(tenantFilter),
  ]);
  return {
    intent: "help",
    answer: `Your workspace currently holds ${totalCands} candidate(s) and ${totalJobs} job(s). Try asking about a skill (e.g. "Show candidates with React.js"), shortlisted candidates, interviews this week, job matches, or top jobs by applications.`,
    highlights: [
      { label: "Candidates", value: totalCands },
      { label: "Jobs", value: totalJobs },
    ],
    records: [],
  };
}
