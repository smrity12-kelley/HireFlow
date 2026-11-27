import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import dotenv from "dotenv";
import fs from "fs";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import multer from "multer";

dotenv.config();

const app = express();

const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:5173")
  .split(",")
  .map((o) => o.trim().replace(/\/$/, ""))
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      const cleanOrigin = origin.replace(/\/$/, "");
      if (
        allowedOrigins.includes(cleanOrigin) ||
        cleanOrigin === "http://localhost:5173" ||
        cleanOrigin === "http://127.0.0.1:5173"
      ) {
        return callback(null, true);
      }
      return callback(null, true);
    },
    credentials: true,
  })
);

app.use(express.json());
app.use("/uploads", express.static("uploads"));

if (!fs.existsSync("uploads")) {
  fs.mkdirSync("uploads");
}

const escapeRegex = (str = "") =>
  String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const APPLICATION_STATUSES = [
  "Applied",
  "Under Review",
  "Shortlisted",
  "Interview",
  "Selected",
  "Rejected",
  "Hired",
];

/* =========================================================
   SCHEMAS (Preserved cleanly for backwards compatibility)
========================================================= */

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, unique: true, required: true },
    password: { type: String, required: true },
    role: {
      type: String,
      enum: ["admin", "hr", "candidate"],
      default: "candidate",
    },
    phone: String,
    skills: [String],
    education: String,
    experience: String,
    resume: String,
  },
  { timestamps: true }
);

const jobSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    description: { type: String, required: true },
    skills: [String],
    experience: String,
    salary: String,
    location: String,
    type: { type: String, default: "Full-time" },
    deadline: String,
    status: { type: String, default: "open" },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

const applicationSchema = new mongoose.Schema(
  {
    candidate: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    job: { type: mongoose.Schema.Types.ObjectId, ref: "Job" },
    coverLetter: String,
    status: {
      type: String,
      enum: APPLICATION_STATUSES,
      default: "Applied",
    },
    appliedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

const interviewSchema = new mongoose.Schema(
  {
    application: { type: mongoose.Schema.Types.ObjectId, ref: "Application" },
    date: { type: String, required: true },
    time: { type: String, required: true },
    mode: { type: String, default: "Online" },
    meetingLink: String,
    notes: String,
    feedback: String,
    result: { type: String, default: "Pending" },
  },
  { timestamps: true }
);

const User = mongoose.model("User", userSchema);
const Job = mongoose.model("Job", jobSchema);
const Application = mongoose.model("Application", applicationSchema);
const Interview = mongoose.model("Interview", interviewSchema);

/* =========================================================
   MIDDLEWARE
========================================================= */

const auth = (req, res, next) => {
  try {
    const token = (req.headers.authorization || "").replace("Bearer ", "");
    if (!token) {
      return res.status(401).json({ message: "Authentication required" });
    }
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch (error) {
    res.status(401).json({ message: "Invalid or expired token" });
  }
};

const optionalAuth = (req, _res, next) => {
  try {
    const token = (req.headers.authorization || "").replace("Bearer ", "");
    if (token) {
      req.user = jwt.verify(token, process.env.JWT_SECRET);
    }
  } catch {
    // Ignore invalid optional token
  }
  next();
};

const allow = (...roles) => {
  return (req, res, next) => {
    if (roles.includes(req.user.role)) {
      next();
    } else {
      res.status(403).json({ message: "Access denied" });
    }
  };
};

const upload = multer({
  storage: multer.diskStorage({
    destination: "uploads/",
    filename: (_req, file, cb) => {
      const filename =
        Date.now() + "-" + file.originalname.replace(/\s+/g, "-");
      cb(null, filename);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
});

/* =========================================================
   HOME & HEALTH
========================================================= */

app.get("/", (_req, res) => {
  res.json({ message: "Recruitment Management API running" });
});

app.get("/api/health", (_req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  res.status(dbReady ? 200 : 503).json({
    status: dbReady ? "ok" : "degraded",
    database: dbReady ? "connected" : "disconnected",
  });
});

/* =========================================================
   AUTH
========================================================= */

app.post("/api/auth/register", async (req, res) => {
  try {
    const { name, email, password, role = "candidate" } = req.body;

    if (!name?.trim() || !email?.trim() || !password) {
      return res
        .status(400)
        .json({ message: "Name, email and password are required" });
    }
    if (password.length < 6) {
      return res
        .status(400)
        .json({ message: "Password must be at least 6 characters" });
    }

    const cleanEmail = email.trim().toLowerCase();
    const existingUser = await User.findOne({
      email: new RegExp("^" + escapeRegex(cleanEmail) + "$", "i"),
    });

    if (existingUser) {
      return res.status(409).json({ message: "Email already registered" });
    }

    const hash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name: name.trim(),
      email: cleanEmail,
      password: hash,
      role: ["candidate", "hr", "admin"].includes(role) ? role : "candidate",
    });

    res.status(201).json({
      message: "Registration successful",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const { email = "", password = "" } = req.body;
    const cleanEmail = email.trim();

    if (!cleanEmail || !password) {
      return res
        .status(400)
        .json({ message: "Email and password are required" });
    }

    const user = await User.findOne({
      email: new RegExp("^" + escapeRegex(cleanEmail) + "$", "i"),
    });

    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const token = jwt.sign(
      {
        id: user._id.toString(),
        role: user.role,
        name: user.name,
      },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

/* =========================================================
   USERS / PROFILE / PASSWORD
========================================================= */

app.get("/api/users/me", auth, async (req, res) => {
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

app.put("/api/users/me", auth, async (req, res) => {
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

app.put("/api/users/me/password", auth, async (req, res) => {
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

    res.json({ message: "Password updated successfully" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

app.post(
  "/api/users/resume",
  auth,
  upload.single("resume"),
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: "Resume file required" });
      }

      const user = await User.findByIdAndUpdate(
        req.user.id,
        { resume: "/uploads/" + req.file.filename },
        { new: true }
      ).select("-password");

      res.json({
        message: "Resume uploaded",
        resume: user.resume,
      });
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);

/* =========================================================
   CANDIDATES DIRECTORY (HR / ADMIN)
========================================================= */

app.get(
  "/api/candidates",
  auth,
  allow("admin", "hr"),
  async (req, res) => {
    try {
      const { search = "", skill = "", status = "" } = req.query;
      const filter = { role: "candidate" };

      if (search.trim()) {
        const rx = new RegExp(escapeRegex(search.trim()), "i");
        filter.$or = [
          { name: rx },
          { email: rx },
          { education: rx },
          { experience: rx },
          { skills: { $in: [rx] } },
        ];
      }

      if (skill.trim()) {
        filter.skills = { $in: [new RegExp(escapeRegex(skill.trim()), "i")] };
      }

      const candidates = await User.find(filter)
        .select("-password")
        .sort({ createdAt: -1 })
        .lean();

      const candidateIds = candidates.map((c) => c._id);
      const [apps, interviews] = await Promise.all([
        Application.find({ candidate: { $in: candidateIds } })
          .populate("job", "title")
          .sort({ createdAt: -1 })
          .lean(),
        Interview.find().select("application result date").lean(),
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

app.get(
  "/api/candidates/:id",
  auth,
  allow("admin", "hr"),
  async (req, res) => {
    try {
      const candidate = await User.findOne({
        _id: req.params.id,
        role: "candidate",
      })
        .select("-password")
        .lean();

      if (!candidate) {
        return res.status(404).json({ message: "Candidate not found" });
      }

      const applications = await Application.find({ candidate: candidate._id })
        .populate("job", "title location type salary status")
        .sort({ createdAt: -1 })
        .lean();

      const appIds = applications.map((a) => a._id);
      const interviews = await Interview.find({ application: { $in: appIds } })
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

/* =========================================================
   JOBS
========================================================= */

app.get("/api/jobs", optionalAuth, async (req, res) => {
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
    const isStaff = req.user && ["admin", "hr"].includes(req.user.role);

    if (status === "all" && isStaff) {
      // No status filter
    } else if (status && status !== "all") {
      filter.status = isStaff ? status : "open";
    } else {
      filter.status = "open";
    }

    if (search.trim()) {
      const rx = new RegExp(escapeRegex(search.trim()), "i");
      filter.$or = [{ title: rx }, { description: rx }, { skills: { $in: [rx] } }];
    }

    if (location.trim()) {
      filter.location = new RegExp(escapeRegex(location.trim()), "i");
    }

    if (type) {
      filter.type = type;
    }

    const sort = { createdAt: -1 };
    const total = await Job.countDocuments(filter);

    let query = Job.find(filter).populate("createdBy", "name").sort(sort);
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

app.get("/api/jobs/:id", optionalAuth, async (req, res) => {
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

app.post("/api/jobs", auth, allow("admin", "hr"), async (req, res) => {
  try {
    const data = {
      ...req.body,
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
    res.status(201).json(job);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

app.put("/api/jobs/:id", auth, allow("admin", "hr"), async (req, res) => {
  try {
    const data = { ...req.body };

    if (typeof data.skills === "string") {
      data.skills = data.skills
        .split(",")
        .map((skill) => skill.trim())
        .filter(Boolean);
    }

    const job = await Job.findByIdAndUpdate(req.params.id, data, {
      new: true,
    });

    if (!job) {
      return res.status(404).json({ message: "Job not found" });
    }

    res.json(job);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

app.delete("/api/jobs/:id", auth, allow("admin", "hr"), async (req, res) => {
  try {
    const deleted = await Job.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ message: "Job not found" });
    }
    res.json({ message: "Job deleted" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

/* =========================================================
   APPLICATIONS
========================================================= */

app.post(
  "/api/applications",
  auth,
  allow("candidate"),
  async (req, res) => {
    try {
      const { jobId, coverLetter = "" } = req.body;

      const existing = await Application.findOne({
        candidate: req.user.id,
        job: jobId,
      });

      if (existing) {
        return res.status(409).json({ message: "Already applied" });
      }

      const job = await Job.findById(jobId);
      if (!job) {
        return res.status(404).json({ message: "Job not found" });
      }
      if (job.status && job.status !== "open") {
        return res
          .status(400)
          .json({ message: "This position is no longer accepting applications" });
      }

      const application = await Application.create({
        candidate: req.user.id,
        job: jobId,
        coverLetter,
      });

      res.status(201).json(application);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);

app.get(
  "/api/applications/my",
  auth,
  allow("candidate"),
  async (req, res) => {
    try {
      const applications = await Application.find({ candidate: req.user.id })
        .populate("job")
        .sort({ createdAt: -1 })
        .lean();

      res.json(applications);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);

app.get(
  "/api/applications",
  auth,
  allow("admin", "hr"),
  async (req, res) => {
    try {
      const { status = "", jobId = "", search = "" } = req.query;
      const filter = {};
      if (status) filter.status = status;
      if (jobId) filter.job = jobId;

      let applications = await Application.find(filter)
        .populate(
          "candidate",
          "name email phone skills education experience resume"
        )
        .populate("job", "title location type salary status")
        .sort({ createdAt: -1 })
        .lean();

      if (search.trim()) {
        const s = search.trim().toLowerCase();
        applications = applications.filter(
          (a) =>
            a.candidate?.name?.toLowerCase().includes(s) ||
            a.candidate?.email?.toLowerCase().includes(s) ||
            a.job?.title?.toLowerCase().includes(s)
        );
      }

      res.json(applications);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);

app.get("/api/applications/:id", auth, async (req, res) => {
  try {
    const application = await Application.findById(req.params.id)
      .populate(
        "candidate",
        "name email phone skills education experience resume"
      )
      .populate("job", "title location type salary experience status deadline")
      .lean();

    if (!application) {
      return res.status(404).json({ message: "Application not found" });
    }

    const isOwner =
      String(application.candidate?._id) === String(req.user.id);
    const isStaff = ["admin", "hr"].includes(req.user.role);

    if (!isOwner && !isStaff) {
      return res.status(403).json({ message: "Access denied" });
    }

    const interviews = await Interview.find({ application: application._id })
      .sort({ date: -1, time: -1 })
      .lean();

    res.json({ ...application, interviews });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

app.put(
  "/api/applications/:id/status",
  auth,
  allow("admin", "hr"),
  async (req, res) => {
    try {
      const { status } = req.body;
      if (!APPLICATION_STATUSES.includes(status)) {
        return res.status(400).json({ message: "Invalid application status" });
      }

      const application = await Application.findByIdAndUpdate(
        req.params.id,
        { status },
        { new: true }
      )
        .populate("candidate", "name email phone skills resume")
        .populate("job", "title location");

      if (!application) {
        return res.status(404).json({ message: "Application not found" });
      }

      res.json(application);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);

/* =========================================================
   INTERVIEWS
========================================================= */

app.post(
  "/api/interviews",
  auth,
  allow("admin", "hr"),
  async (req, res) => {
    try {
      const { application, date, time, mode, meetingLink, notes } = req.body;

      if (!application || !date || !time) {
        return res
          .status(400)
          .json({ message: "Application, date and time are required" });
      }

      const applicationExists = await Application.findById(application);
      if (!applicationExists) {
        return res.status(404).json({ message: "Application not found" });
      }

      const interview = await Interview.create({
        application,
        date,
        time,
        mode,
        meetingLink,
        notes,
      });

      await Application.findByIdAndUpdate(application, { status: "Interview" });

      const populated = await Interview.findById(interview._id).populate({
        path: "application",
        populate: [
          { path: "candidate", select: "name email phone" },
          { path: "job", select: "title location" },
        ],
      });

      res.status(201).json(populated);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);

app.get(
  "/api/interviews/my",
  auth,
  allow("candidate"),
  async (req, res) => {
    try {
      const applications = await Application.find({
        candidate: req.user.id,
      }).select("_id");
      const applicationIds = applications.map((a) => a._id);

      const interviews = await Interview.find({
        application: { $in: applicationIds },
      })
        .populate({
          path: "application",
          populate: [
            { path: "candidate", select: "name email phone" },
            { path: "job", select: "title location type" },
          ],
        })
        .sort({ date: 1, time: 1 });

      res.json(interviews);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);

app.get(
  "/api/interviews",
  auth,
  allow("admin", "hr"),
  async (_req, res) => {
    try {
      const interviews = await Interview.find()
        .populate({
          path: "application",
          populate: [
            { path: "candidate", select: "name email phone skills resume" },
            { path: "job", select: "title location type" },
          ],
        })
        .sort({ date: 1, time: 1 });

      res.json(interviews);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);

app.put(
  "/api/interviews/:id",
  auth,
  allow("admin", "hr"),
  async (req, res) => {
    try {
      const allowed = [
        "date",
        "time",
        "mode",
        "meetingLink",
        "notes",
        "feedback",
        "result",
      ];
      const updates = {};
      allowed.forEach((key) => {
        if (req.body[key] !== undefined) updates[key] = req.body[key];
      });

      const interview = await Interview.findByIdAndUpdate(
        req.params.id,
        updates,
        { new: true }
      ).populate({
        path: "application",
        populate: [
          { path: "candidate", select: "name email phone" },
          { path: "job", select: "title location" },
        ],
      });

      if (!interview) {
        return res.status(404).json({ message: "Interview not found" });
      }

      if (
        updates.result !== undefined &&
        interview.result &&
        interview.result !== "Pending"
      ) {
        let applicationStatus = "Rejected";
        if (interview.result === "Selected") {
          applicationStatus = "Selected";
        }
        await Application.findByIdAndUpdate(interview.application._id || interview.application, {
          status: applicationStatus,
        });
      }

      res.json(interview);
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);

app.delete(
  "/api/interviews/:id",
  auth,
  allow("admin", "hr"),
  async (req, res) => {
    try {
      const deleted = await Interview.findByIdAndDelete(req.params.id);
      if (!deleted) {
        return res.status(404).json({ message: "Interview not found" });
      }
      res.json({ message: "Interview cancelled" });
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  }
);

/* =========================================================
   DASHBOARD & REAL ANALYTICS + NOTIFICATIONS
========================================================= */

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

app.get("/api/dashboard", auth, allow("admin", "hr"), async (_req, res) => {
  try {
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
      Job.countDocuments(),
      Job.countDocuments({ status: "open" }),
      User.countDocuments({ role: "candidate" }),
      Application.countDocuments(),
      Application.countDocuments({ status: "Shortlisted" }),
      Application.countDocuments({ status: "Hired" }),
      Interview.countDocuments({ result: "Pending" }),
      Interview.countDocuments(),
      Application.aggregate([
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
      Application.aggregate([
        { $match: { createdAt: { $gte: sixMonthsAgo } } },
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
        { $match: { createdAt: { $gte: sixMonthsAgo } } },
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
      Application.find()
        .populate("candidate", "name email")
        .populate("job", "title location")
        .sort({ createdAt: -1 })
        .limit(6)
        .lean(),
      Interview.find({ result: "Pending" })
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
      Job.find().sort({ createdAt: -1 }).limit(4).lean(),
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

app.get(
  "/api/dashboard/candidate",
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
        underReview: statusCounts["Under Review"] || 0,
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

app.get("/api/notifications", auth, async (req, res) => {
  try {
    if (req.user.role === "candidate") {
      const apps = await Application.find({ candidate: req.user.id })
        .populate("job", "title")
        .sort({ updatedAt: -1 })
        .limit(6)
        .lean();
      const appIds = apps.map((a) => a._id);
      const interviews = await Interview.find({ application: { $in: appIds } })
        .populate({
          path: "application",
          populate: { path: "job", select: "title" },
        })
        .sort({ createdAt: -1 })
        .limit(4)
        .lean();

      const items = [
        ...interviews.map((iv) => ({
          id: `iv-${iv._id}`,
          category: "interview",
          title: `Interview ${iv.result === "Pending" ? "scheduled" : iv.result.toLowerCase()}`,
          description: `${iv.application?.job?.title || "Role"} · ${iv.date} at ${iv.time}`,
          link: "/interviews",
          timestamp: iv.updatedAt || iv.createdAt,
        })),
        ...apps.map((a) => ({
          id: `app-${a._id}`,
          category: "application",
          title: `${a.job?.title || "Application"} — ${a.status}`,
          description: `Application status is currently ${a.status}`,
          link: "/applications",
          timestamp: a.updatedAt || a.createdAt,
        })),
      ]
        .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
        .slice(0, 8);

      return res.json(items);
    }

    const [apps, interviews] = await Promise.all([
      Application.find()
        .populate("candidate", "name")
        .populate("job", "title")
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
      Interview.find({ result: "Pending" })
        .populate({
          path: "application",
          populate: [
            { path: "candidate", select: "name" },
            { path: "job", select: "title" },
          ],
        })
        .sort({ createdAt: -1 })
        .limit(4)
        .lean(),
    ]);

    const items = [
      ...apps.map((a) => ({
        id: `app-${a._id}`,
        category: "application",
        title: `New application from ${a.candidate?.name || "Candidate"}`,
        description: `${a.job?.title || "Position"} · ${a.status}`,
        link: "/applications",
        timestamp: a.createdAt,
      })),
      ...interviews.map((iv) => ({
        id: `iv-${iv._id}`,
        category: "interview",
        title: `Upcoming interview: ${iv.application?.candidate?.name || "Candidate"}`,
        description: `${iv.application?.job?.title || "Position"} · ${iv.date} ${iv.time}`,
        link: "/interviews",
        timestamp: iv.createdAt,
      })),
    ]
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      .slice(0, 8);

    res.json(items);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

/* =========================================================
   DATABASE CONNECTION
========================================================= */

const PORT = process.env.PORT || 5000;
const MONGODB_URI =
  process.env.MONGODB_URI ||
  "mongodb://127.0.0.1:27017/recruitment_management";

mongoose
  .connect(MONGODB_URI)
  .then(() => {
    console.log("MongoDB connected successfully");
    app.listen(PORT, () => {
      console.log(`Backend running: http://localhost:${PORT}`);
    });
  })
  .catch((error) => {
    console.error("MongoDB connection failed:", error.message);
    process.exit(1);
  });
