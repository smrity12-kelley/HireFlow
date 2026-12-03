import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { User } from "../models/User.js";
import { Company, PLAN_LIMITS } from "../models/Company.js";
import { ALL_ROLES, STAFF_ROLES, escapeRegex } from "../middleware/auth.js";
import { recordAudit } from "../services/auditService.js";
import { ensureDefaultWorkspaceAndMigrate } from "../services/tenantMigration.js";

const router = Router();

router.post("/register", async (req, res) => {
  try {
    const {
      name,
      email,
      password,
      role = "candidate",
      companyName = "",
    } = req.body;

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

    const requestedRole =
      ALL_ROLES.includes(role) && role !== "super_admin" ? role : "candidate";

    let companyId = undefined;
    if (STAFF_ROLES.includes(requestedRole)) {
      if (companyName?.trim()) {
        const slugBase = companyName
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, "");
        const uniqueSlug = `${slugBase || "workspace"}-${Date.now().toString(36)}`;
        const createdCompany = await Company.create({
          name: companyName.trim(),
          slug: uniqueSlug,
          plan: "starter",
          limits: {
            maxJobs: PLAN_LIMITS.starter.maxJobs,
            maxTeamMembers: PLAN_LIMITS.starter.maxTeamMembers,
            maxCandidates: PLAN_LIMITS.starter.maxCandidates,
          },
        });
        companyId = createdCompany._id;
      } else {
        const def = await ensureDefaultWorkspaceAndMigrate();
        companyId = def._id;
      }
    }

    const hash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name: name.trim(),
      email: cleanEmail,
      password: hash,
      role: requestedRole,
      company: companyId,
    });

    if (companyId && companyName?.trim()) {
      await Company.findByIdAndUpdate(companyId, { createdBy: user._id });
    }

    await recordAudit({
      req,
      actor: user,
      company: companyId,
      action: "auth.register",
      targetType: "User",
      targetId: user._id,
      details: `Registered ${user.role}${companyName ? ` (${companyName.trim()})` : ""}`,
    });

    res.status(201).json({
      message: "Registration successful",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        company: user.company,
      },
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.post("/login", async (req, res) => {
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

    if (STAFF_ROLES.includes(user.role) && !user.company) {
      const def = await ensureDefaultWorkspaceAndMigrate();
      user.company = def._id;
      await user.save();
    }

    const token = jwt.sign(
      {
        id: user._id.toString(),
        role: user.role,
        name: user.name,
        company: user.company ? user.company.toString() : undefined,
      },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    await recordAudit({
      req,
      actor: user,
      company: user.company,
      action: "auth.login",
      targetType: "User",
      targetId: user._id,
      details: `Signed in (${user.role})`,
    });

    res.json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        company: user.company,
      },
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
