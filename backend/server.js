import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import dotenv from "dotenv";
import fs from "fs";
import rateLimit from "express-rate-limit";

import { connectDB } from "./config/db.js";
import { ensureDefaultWorkspaceAndMigrate } from "./services/tenantMigration.js";
import authRoutes from "./routes/authRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import candidateRoutes from "./routes/candidateRoutes.js";
import jobRoutes from "./routes/jobRoutes.js";
import applicationRoutes from "./routes/applicationRoutes.js";
import interviewRoutes from "./routes/interviewRoutes.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";
import aiRoutes from "./routes/aiRoutes.js";
import communicationRoutes from "./routes/communicationRoutes.js";
import analyticsRoutes from "./routes/analyticsRoutes.js";
import careerRoutes from "./routes/careerRoutes.js";
import collaborationRoutes from "./routes/collaborationRoutes.js";
import offerRoutes from "./routes/offerRoutes.js";
import documentRoutes from "./routes/documentRoutes.js";
import enterpriseRoutes from "./routes/enterpriseRoutes.js";

dotenv.config();

const INSECURE_JWT_PLACEHOLDERS = new Set([
  "replace_with_a_long_random_secret",
  "secret",
  "jwt_secret",
  "your_jwt_secret",
  "changeme",
  "default",
]);

function validateJwtConfig() {
  const secret = process.env.JWT_SECRET;
  if (!secret || !secret.trim()) {
    console.error("FATAL: JWT_SECRET environment variable is required.");
    process.exit(1);
  }
  const normalized = secret.trim().toLowerCase();
  if (
    INSECURE_JWT_PLACEHOLDERS.has(normalized) ||
    (process.env.NODE_ENV === "production" && secret.trim().length < 24)
  ) {
    console.error(
      "FATAL: JWT_SECRET is insecure or uses a placeholder value. Configure a strong random secret."
    );
    process.exit(1);
  }
}

validateJwtConfig();

const app = express();
app.set("trust proxy", 1);

const configuredOrigins = (process.env.CLIENT_URL || "")
  .split(",")
  .map((o) => o.trim().replace(/\/$/, ""))
  .filter(Boolean);

const devOrigins =
  process.env.NODE_ENV === "production"
    ? []
    : ["http://localhost:5173", "http://127.0.0.1:5173"];

const allowedOrigins = new Set([...configuredOrigins, ...devOrigins]);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow non-browser / same-origin requests without an Origin header
      if (!origin) return callback(null, true);
      const cleanOrigin = origin.replace(/\/$/, "");
      if (allowedOrigins.has(cleanOrigin)) {
        return callback(null, true);
      }
      return callback(new Error("CORS origin not allowed"));
    },
    credentials: true,
  })
);

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: "Too many authentication requests, please try again shortly.",
  },
});

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 1000,
  standardHeaders: true,
  legacyHeaders: false,
});

app.use(express.json({ limit: "2mb" }));

if (!fs.existsSync("private_uploads")) {
  fs.mkdirSync("private_uploads", { recursive: true });
}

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

app.use("/api", apiLimiter);
app.use("/api/auth", authLimiter, authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/candidates", candidateRoutes);
app.use("/api/jobs", jobRoutes);
app.use("/api/applications", applicationRoutes);
app.use("/api/interviews", interviewRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/careers", careerRoutes);
app.use("/api/collaboration", collaborationRoutes);
app.use("/api/offers", offerRoutes);
app.use("/api/documents", documentRoutes);
app.use("/api/enterprise", enterpriseRoutes);
app.use("/api", communicationRoutes);
app.use("/api", dashboardRoutes);

// Explicit CORS / unexpected error handler without leaking internals
app.use((err, _req, res, _next) => {
  if (err?.message === "CORS origin not allowed") {
    return res.status(403).json({ message: "Origin not allowed by CORS policy" });
  }
  return res.status(err?.status || 500).json({
    message: err?.message || "Internal server error",
  });
});

const PORT = process.env.PORT || 5000;

connectDB()
  .then(async () => {
    await ensureDefaultWorkspaceAndMigrate();
    app.listen(PORT, () => {
      console.log(`Backend running: http://localhost:${PORT}`);
    });
  })
  .catch((error) => {
    console.error("MongoDB connection failed:", error.message);
    process.exit(1);
  });
