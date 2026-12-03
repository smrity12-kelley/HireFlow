import nodemailer from "nodemailer";
import { EmailTemplate } from "../models/EmailTemplate.js";
import { EmailLog } from "../models/EmailLog.js";
import { Notification } from "../models/Notification.js";
import { User } from "../models/User.js";

const DEFAULT_TEMPLATES = [
  {
    key: "application_confirmation",
    name: "Application Confirmation",
    requiresApproval: false,
    subject: "Application received for {{jobTitle}} — HireFlow",
    body: "Hi {{candidateName}},\n\nThank you for applying for the {{jobTitle}} position. Our talent team has received your application and will review your profile shortly.\n\nBest regards,\nHireFlow Talent Team",
  },
  {
    key: "shortlisted",
    name: "Shortlisting Notification",
    requiresApproval: true,
    subject: "Good news: Shortlisted for {{jobTitle}}",
    body: "Hi {{candidateName}},\n\nWe are pleased to share that your application for {{jobTitle}} has been shortlisted by our hiring team. We will reach out shortly with next steps.\n\nBest regards,\nHireFlow Talent Team",
  },
  {
    key: "interview_invitation",
    name: "Interview Invitation",
    requiresApproval: true,
    subject: "Interview Invitation: {{jobTitle}} on {{date}}",
    body: "Hi {{candidateName}},\n\nYou are invited to an interview for {{jobTitle}}.\n\nDate: {{date}}\nTime: {{time}}\nMode: {{mode}}\nMeeting / Location: {{meetingLink}}\n\nPlease let us know if you need any accommodations.\n\nBest regards,\nHireFlow Talent Team",
  },
  {
    key: "interview_reminder",
    name: "Interview Reminder",
    requiresApproval: false,
    subject: "Reminder: Upcoming Interview for {{jobTitle}} ({{date}})",
    body: "Hi {{candidateName}},\n\nThis is a friendly reminder about your upcoming {{mode}} interview for {{jobTitle}} scheduled on {{date}} at {{time}}.\nLink / Location: {{meetingLink}}\n\nBest regards,\nHireFlow Talent Team",
  },
  {
    key: "status_update",
    name: "Application Status Update",
    requiresApproval: true,
    subject: "Application update for {{jobTitle}}: {{status}}",
    body: "Hi {{candidateName}},\n\nYour application for {{jobTitle}} has been updated to: {{status}}.\n\nYou can view your live application progress in your HireFlow dashboard.\n\nBest regards,\nHireFlow Talent Team",
  },
  {
    key: "selected",
    name: "Selection Notification",
    requiresApproval: true,
    subject: "Congratulations! Selected for {{jobTitle}}",
    body: "Hi {{candidateName}},\n\nCongratulations! Following your interview process for {{jobTitle}}, our hiring team has selected you to move forward to the next step.\n\nBest regards,\nHireFlow Talent Team",
  },
  {
    key: "rejected",
    name: "Application Outcome Notification",
    requiresApproval: true,
    subject: "Update on your application for {{jobTitle}}",
    body: "Hi {{candidateName}},\n\nThank you for taking the time to apply for {{jobTitle}}. After careful review, we have decided not to move forward at this time. We appreciate your interest and encourage you to apply for future openings.\n\nBest regards,\nHireFlow Talent Team",
  },
];

export async function ensureDefaultTemplates() {
  const existing = await EmailTemplate.find().select("key").lean();
  const keys = new Set(existing.map((t) => t.key));
  const missing = DEFAULT_TEMPLATES.filter((t) => !keys.has(t.key));
  if (missing.length > 0) {
    await EmailTemplate.insertMany(missing, { ordered: false }).catch(() => {});
  }
}

export function renderTemplateString(str = "", vars = {}) {
  return String(str).replace(/\{\{(\w+)\}\}/g, (_, k) =>
    vars[k] !== undefined && vars[k] !== null ? String(vars[k]) : ""
  );
}

function getTransporter() {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!host || !user || !pass) return null;

  return nodemailer.createTransport({
    host,
    port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: { user, pass },
  });
}

export async function dispatchEmailLog(logDoc) {
  const transporter = getTransporter();
  logDoc.attempts = (logDoc.attempts || 0) + 1;

  if (!transporter) {
    logDoc.status = "failed";
    logDoc.errorMessage =
      "SMTP credentials (SMTP_HOST, SMTP_USER, SMTP_PASS) are not configured in backend environment variables.";
    await logDoc.save();
    return logDoc;
  }

  try {
    await transporter.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to: logDoc.recipientEmail,
      subject: logDoc.subject,
      text: logDoc.body,
    });
    logDoc.status = "sent";
    logDoc.errorMessage = "";
    logDoc.sentAt = new Date();
  } catch (err) {
    logDoc.status = "failed";
    logDoc.errorMessage = err.message || "SMTP delivery failed";
  }

  await logDoc.save();
  return logDoc;
}

export async function queueCandidateEmail({
  templateKey,
  recipientEmail,
  recipientName,
  vars = {},
  applicationId,
  candidateId,
  company,
  createdBy,
  autoSendIfNoApproval = true,
}) {
  if (!recipientEmail) return null;
  await ensureDefaultTemplates();

  const tpl = await EmailTemplate.findOne({ key: templateKey }).lean();
  if (!tpl) return null;

  const subject = renderTemplateString(tpl.subject, {
    candidateName: recipientName || "Candidate",
    ...vars,
  });
  const body = renderTemplateString(tpl.body, {
    candidateName: recipientName || "Candidate",
    ...vars,
  });

  const log = await EmailLog.create({
    recipientEmail,
    recipientName,
    templateKey,
    subject,
    body,
    status: "pending_approval",
    application: applicationId || undefined,
    candidate: candidateId || undefined,
    company: company || undefined,
    createdBy: createdBy || undefined,
  });

  if (!tpl.requiresApproval && autoSendIfNoApproval) {
    return dispatchEmailLog(log);
  }
  return log;
}

export async function createNotification({
  userId,
  category = "system",
  title,
  description = "",
  link = "/dashboard",
}) {
  if (!userId || !title) return null;
  return Notification.create({
    user: userId,
    category,
    title,
    description,
    link,
  });
}

export async function notifyStaff({
  company,
  category = "system",
  title,
  description = "",
  link = "/dashboard",
}) {
  const filter = {
    role: {
      $in: ["super_admin", "company_admin", "admin", "hr_manager", "hr", "recruiter"],
    },
    ...(company ? { company } : {}),
  };
  const staffUsers = await User.find(filter).select("_id").lean();
  if (!staffUsers.length) return;
  await Notification.insertMany(
    staffUsers.map((u) => ({
      user: u._id,
      category,
      title,
      description,
      link,
    }))
  );
}
