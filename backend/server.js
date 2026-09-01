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

app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
  })
);

app.use(express.json());
app.use("/uploads", express.static("uploads"));

if (!fs.existsSync("uploads")) {
  fs.mkdirSync("uploads");
}

/* =========================================================
   USER SCHEMA
========================================================= */

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
    },

    email: {
      type: String,
      unique: true,
      required: true,
    },

    password: {
      type: String,
      required: true,
    },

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
  {
    timestamps: true,
  }
);

/* =========================================================
   JOB SCHEMA
========================================================= */

const jobSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
    },

    description: {
      type: String,
      required: true,
    },

    skills: [String],

    experience: String,

    salary: String,

    location: String,

    type: {
      type: String,
      default: "Full-time",
    },

    deadline: String,

    status: {
      type: String,
      default: "open",
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
  },
  {
    timestamps: true,
  }
);

/* =========================================================
   APPLICATION SCHEMA
========================================================= */

const applicationSchema = new mongoose.Schema(
  {
    candidate: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },

    job: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Job",
    },

    coverLetter: String,

    status: {
      type: String,

      enum: [
        "Applied",
        "Under Review",
        "Shortlisted",
        "Interview",
        "Selected",
        "Rejected",
        "Hired",
      ],

      default: "Applied",
    },

    appliedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

/* =========================================================
   INTERVIEW SCHEMA
========================================================= */

const interviewSchema = new mongoose.Schema(
  {
    application: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Application",
    },

    date: {
      type: String,
      required: true,
    },

    time: {
      type: String,
      required: true,
    },

    mode: {
      type: String,
      default: "Online",
    },

    meetingLink: String,

    notes: String,

    feedback: String,

    result: {
      type: String,
      default: "Pending",
    },
  },
  {
    timestamps: true,
  }
);

/* =========================================================
   MODELS
========================================================= */

const User = mongoose.model("User", userSchema);

const Job = mongoose.model("Job", jobSchema);

const Application = mongoose.model(
  "Application",
  applicationSchema
);

const Interview = mongoose.model(
  "Interview",
  interviewSchema
);

/* =========================================================
   AUTHENTICATION MIDDLEWARE
========================================================= */

const auth = (req, res, next) => {
  try {
    const token = (
      req.headers.authorization || ""
    ).replace("Bearer ", "");

    if (!token) {
      return res.status(401).json({
        message: "Authentication required",
      });
    }

    req.user = jwt.verify(
      token,
      process.env.JWT_SECRET
    );

    next();
  } catch (error) {
    res.status(401).json({
      message: "Invalid or expired token",
    });
  }
};

/* =========================================================
   ROLE MIDDLEWARE
========================================================= */

const allow = (...roles) => {
  return (req, res, next) => {
    if (roles.includes(req.user.role)) {
      next();
    } else {
      res.status(403).json({
        message: "Access denied",
      });
    }
  };
};

/* =========================================================
   FILE UPLOAD
========================================================= */

const upload = multer({
  storage: multer.diskStorage({
    destination: "uploads/",

    filename: (req, file, cb) => {
      const filename =
        Date.now() +
        "-" +
        file.originalname.replace(/\s+/g, "-");

      cb(null, filename);
    },
  }),

  limits: {
    fileSize: 5 * 1024 * 1024,
  },
});

/* =========================================================
   HOME
========================================================= */

app.get("/", (req, res) => {
  res.json({
    message: "Recruitment Management API running",
  });
});

/* =========================================================
   AUTH - REGISTER
========================================================= */

app.post("/api/auth/register", async (req, res) => {
  try {
    const {
      name,
      email,
      password,
      role = "candidate",
    } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        message:
          "Name, email and password are required",
      });
    }

    const existingUser = await User.findOne({
      email,
    });

    if (existingUser) {
      return res.status(409).json({
        message: "Email already registered",
      });
    }

    const hash = await bcrypt.hash(password, 10);

    const user = await User.create({
      name,
      email,
      password: hash,

      role: [
        "candidate",
        "hr",
        "admin",
      ].includes(role)
        ? role
        : "candidate",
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
    res.status(500).json({
      message: error.message,
    });
  }
});

/* =========================================================
   AUTH - LOGIN
========================================================= */

app.post("/api/auth/login", async (req, res) => {
  try {
    const {
      email,
      password,
    } = req.body;

    const user = await User.findOne({
      email,
    });

    if (
      !user ||
      !(await bcrypt.compare(
        password,
        user.password
      ))
    ) {
      return res.status(401).json({
        message: "Invalid email or password",
      });
    }

    const token = jwt.sign(
      {
        id: user._id.toString(),
        role: user.role,
        name: user.name,
      },

      process.env.JWT_SECRET,

      {
        expiresIn: "7d",
      }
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
    res.status(500).json({
      message: error.message,
    });
  }
});

/* =========================================================
   USER - GET PROFILE
========================================================= */

app.get("/api/users/me", auth, async (req, res) => {
  try {
    const user = await User.findById(
      req.user.id
    ).select("-password");

    res.json(user);
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
});

/* =========================================================
   USER - UPDATE PROFILE
========================================================= */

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

    const user =
      await User.findByIdAndUpdate(
        req.user.id,
        data,
        {
          new: true,
        }
      ).select("-password");

    res.json(user);
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
});

/* =========================================================
   USER - UPLOAD RESUME
========================================================= */

app.post(
  "/api/users/resume",
  auth,
  upload.single("resume"),
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({
          message: "Resume file required",
        });
      }

      const user =
        await User.findByIdAndUpdate(
          req.user.id,
          {
            resume:
              "/uploads/" +
              req.file.filename,
          },
          {
            new: true,
          }
        ).select("-password");

      res.json({
        message: "Resume uploaded",
        resume: user.resume,
      });
    } catch (error) {
      res.status(500).json({
        message: error.message,
      });
    }
  }
);

/* =========================================================
   JOBS - GET ALL JOBS
========================================================= */

app.get("/api/jobs", async (req, res) => {
  try {
    const {
      search = "",
      location = "",
      type = "",
    } = req.query;

    const filter = {
      status: "open",
    };

    if (search) {
      filter.$or = [
        {
          title: new RegExp(
            search,
            "i"
          ),
        },

        {
          description: new RegExp(
            search,
            "i"
          ),
        },

        {
          skills: {
            $in: [
              new RegExp(
                search,
                "i"
              ),
            ],
          },
        },
      ];
    }

    if (location) {
      filter.location = new RegExp(
        location,
        "i"
      );
    }

    if (type) {
      filter.type = type;
    }

    const jobs = await Job.find(filter)
      .populate("createdBy", "name")
      .sort({
        createdAt: -1,
      });

    res.json(jobs);
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
});

/* =========================================================
   JOB - GET SINGLE JOB
========================================================= */

app.get("/api/jobs/:id", async (req, res) => {
  try {
    const job = await Job.findById(
      req.params.id
    ).populate("createdBy", "name");

    if (!job) {
      return res.status(404).json({
        message: "Job not found",
      });
    }

    res.json(job);
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
});

/* =========================================================
   JOB - CREATE
========================================================= */

app.post(
  "/api/jobs",
  auth,
  allow("admin", "hr"),
  async (req, res) => {
    try {
      const data = {
        ...req.body,
        createdBy: req.user.id,
      };

      if (typeof data.skills === "string") {
        data.skills = data.skills
          .split(",")
          .map((skill) => skill.trim())
          .filter(Boolean);
      }

      const job = await Job.create(data);

      res.status(201).json(job);
    } catch (error) {
      res.status(500).json({
        message: error.message,
      });
    }
  }
);

/* =========================================================
   JOB - UPDATE
========================================================= */

app.put(
  "/api/jobs/:id",
  auth,
  allow("admin", "hr"),
  async (req, res) => {
    try {
      const data = {
        ...req.body,
      };

      if (typeof data.skills === "string") {
        data.skills = data.skills
          .split(",")
          .map((skill) => skill.trim())
          .filter(Boolean);
      }

      const job =
        await Job.findByIdAndUpdate(
          req.params.id,
          data,
          {
            new: true,
          }
        );

      res.json(job);
    } catch (error) {
      res.status(500).json({
        message: error.message,
      });
    }
  }
);

/* =========================================================
   JOB - DELETE
========================================================= */

app.delete(
  "/api/jobs/:id",
  auth,
  allow("admin", "hr"),
  async (req, res) => {
    try {
      await Job.findByIdAndDelete(
        req.params.id
      );

      res.json({
        message: "Job deleted",
      });
    } catch (error) {
      res.status(500).json({
        message: error.message,
      });
    }
  }
);

/* =========================================================
   APPLICATION - CREATE
========================================================= */

app.post(
  "/api/applications",
  auth,
  allow("candidate"),
  async (req, res) => {
    try {
      const {
        jobId,
        coverLetter = "",
      } = req.body;

      const existing =
        await Application.findOne({
          candidate: req.user.id,
          job: jobId,
        });

      if (existing) {
        return res.status(409).json({
          message: "Already applied",
        });
      }

      const job = await Job.findById(
        jobId
      );

      if (!job) {
        return res.status(404).json({
          message: "Job not found",
        });
      }

      const application =
        await Application.create({
          candidate: req.user.id,
          job: jobId,
          coverLetter,
        });

      res.status(201).json(application);
    } catch (error) {
      res.status(500).json({
        message: error.message,
      });
    }
  }
);

/* =========================================================
   APPLICATION - CANDIDATE APPLICATIONS
========================================================= */

app.get(
  "/api/applications/my",
  auth,
  allow("candidate"),
  async (req, res) => {
    try {
      const applications =
        await Application.find({
          candidate: req.user.id,
        })
          .populate("job")
          .sort({
            createdAt: -1,
          });

      res.json(applications);
    } catch (error) {
      res.status(500).json({
        message: error.message,
      });
    }
  }
);

/* =========================================================
   APPLICATION - HR/ADMIN ALL
========================================================= */

app.get(
  "/api/applications",
  auth,
  allow("admin", "hr"),
  async (req, res) => {
    try {
      const applications =
        await Application.find()
          .populate(
            "candidate",
            "name email phone skills resume"
          )
          .populate(
            "job",
            "title location"
          )
          .sort({
            createdAt: -1,
          });

      res.json(applications);
    } catch (error) {
      res.status(500).json({
        message: error.message,
      });
    }
  }
);

/* =========================================================
   APPLICATION - UPDATE STATUS
========================================================= */

app.put(
  "/api/applications/:id/status",
  auth,
  allow("admin", "hr"),
  async (req, res) => {
    try {
      const application =
        await Application.findByIdAndUpdate(
          req.params.id,
          {
            status: req.body.status,
          },
          {
            new: true,
          }
        )
          .populate(
            "candidate",
            "name email"
          )
          .populate(
            "job",
            "title"
          );

      if (!application) {
        return res.status(404).json({
          message: "Application not found",
        });
      }

      res.json(application);
    } catch (error) {
      res.status(500).json({
        message: error.message,
      });
    }
  }
);

/* =========================================================
   INTERVIEW - CREATE
========================================================= */

app.post(
  "/api/interviews",
  auth,
  allow("admin", "hr"),
  async (req, res) => {
    try {
      const {
        application,
        date,
        time,
        mode,
        meetingLink,
        notes,
      } = req.body;

      if (!application || !date || !time) {
        return res.status(400).json({
          message:
            "Application, date and time are required",
        });
      }

      const applicationExists =
        await Application.findById(
          application
        );

      if (!applicationExists) {
        return res.status(404).json({
          message:
            "Application not found",
        });
      }

      const interview =
        await Interview.create({
          application,
          date,
          time,
          mode,
          meetingLink,
          notes,
        });

      await Application.findByIdAndUpdate(
        application,
        {
          status: "Interview",
        }
      );

      res.status(201).json(interview);
    } catch (error) {
      res.status(500).json({
        message: error.message,
      });
    }
  }
);

/* =========================================================
   INTERVIEW - CANDIDATE
========================================================= */

app.get(
  "/api/interviews/my",
  auth,
  allow("candidate"),
  async (req, res) => {
    try {
      const applications =
        await Application.find({
          candidate: req.user.id,
        }).select("_id");

      const applicationIds =
        applications.map(
          (application) =>
            application._id
        );

      const interviews =
        await Interview.find({
          application: {
            $in: applicationIds,
          },
        })
          .populate({
            path: "application",

            populate: [
              {
                path: "candidate",
                select:
                  "name email phone",
              },

              {
                path: "job",
                select:
                  "title location",
              },
            ],
          })

          .sort({
            date: 1,
            time: 1,
          });

      res.json(interviews);
    } catch (error) {
      res.status(500).json({
        message: error.message,
      });
    }
  }
);

/* =========================================================
   INTERVIEW - HR / ADMIN
========================================================= */

app.get(
  "/api/interviews",
  auth,
  allow("admin", "hr"),
  async (req, res) => {
    try {
      const interviews =
        await Interview.find()
          .populate({
            path: "application",

            populate: [
              {
                path: "candidate",
                select:
                  "name email phone",
              },

              {
                path: "job",
                select:
                  "title location",
              },
            ],
          })

          .sort({
            date: 1,
            time: 1,
          });

      res.json(interviews);
    } catch (error) {
      res.status(500).json({
        message: error.message,
      });
    }
  }
);

/* =========================================================
   INTERVIEW - UPDATE RESULT / FEEDBACK
========================================================= */

app.put(
  "/api/interviews/:id",
  auth,
  allow("admin", "hr"),
  async (req, res) => {
    try {
      const {
        feedback,
        result,
      } = req.body;

      const interview =
        await Interview.findByIdAndUpdate(
          req.params.id,
          {
            feedback,
            result,
          },
          {
            new: true,
          }
        );

      if (!interview) {
        return res.status(404).json({
          message:
            "Interview not found",
        });
      }

      if (
        interview.result &&
        interview.result !== "Pending"
      ) {
        let applicationStatus =
          "Rejected";

        if (
          interview.result ===
          "Selected"
        ) {
          applicationStatus =
            "Selected";
        }

        await Application.findByIdAndUpdate(
          interview.application,
          {
            status:
              applicationStatus,
          }
        );
      }

      res.json(interview);
    } catch (error) {
      res.status(500).json({
        message: error.message,
      });
    }
  }
);

/* =========================================================
   DASHBOARD - HR / ADMIN
========================================================= */

app.get(
  "/api/dashboard",
  auth,
  allow("admin", "hr"),
  async (req, res) => {
    try {
      const [
        jobs,
        candidates,
        applications,
        shortlisted,
        hired,
      ] = await Promise.all([
        Job.countDocuments(),

        User.countDocuments({
          role: "candidate",
        }),

        Application.countDocuments(),

        Application.countDocuments({
          status: "Shortlisted",
        }),

        Application.countDocuments({
          status: "Hired",
        }),
      ]);

      res.json({
        jobs,
        candidates,
        applications,
        shortlisted,
        hired,
      });
    } catch (error) {
      res.status(500).json({
        message: error.message,
      });
    }
  }
);

/* =========================================================
   DASHBOARD - CANDIDATE
========================================================= */

app.get(
  "/api/dashboard/candidate",
  auth,
  allow("candidate"),
  async (req, res) => {
    try {
      const [
        applications,
        interviews,
      ] = await Promise.all([
        Application.countDocuments({
          candidate: req.user.id,
        }),

        Application.countDocuments({
          candidate: req.user.id,
          status: "Interview",
        }),
      ]);

      res.json({
        applications,
        interviews,
      });
    } catch (error) {
      res.status(500).json({
        message: error.message,
      });
    }
  }
);

/* =========================================================
   DATABASE CONNECTION
========================================================= */

const PORT =
  process.env.PORT || 5000;

const MONGODB_URI =
  process.env.MONGODB_URI ||
  "mongodb://127.0.0.1:27017/recruitment_management";

mongoose
  .connect(MONGODB_URI)

  .then(() => {
    console.log(
      "MongoDB connected successfully"
    );

    app.listen(
      PORT,
      () => {
        console.log(
          `Backend running: http://localhost:${PORT}`
        );
      }
    );
  })

  .catch((error) => {
    console.error(
      "MongoDB connection failed:",
      error.message
    );

    process.exit(1);
  });