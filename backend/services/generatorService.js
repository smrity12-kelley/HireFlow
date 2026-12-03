import { callStructuredAI } from "./aiProvider.js";

function splitSkills(skills) {
  if (Array.isArray(skills)) return skills.map((s) => s.trim()).filter(Boolean);
  return String(skills || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export async function generateJobDescription({
  title,
  department = "Engineering",
  experienceLevel = "Mid-Level (2–5 years)",
  skills = [],
  type = "Full-time",
  location = "Remote",
}) {
  const skillList = splitSkills(skills);
  const topSkills = skillList.length ? skillList : ["Problem Solving", "Team Collaboration"];

  const ai = await callStructuredAI(
    "You are an expert technical recruiter and HR copywriter. Generate a clear, inclusive, professional job description in JSON with keys: summary (string), responsibilities (string[]), requiredQualifications (string[]), preferredSkills (string[]), benefits (string[]).",
    JSON.stringify({
      title,
      department,
      experienceLevel,
      skills: topSkills,
      type,
      location,
    })
  );

  const summary =
    ai?.summary ||
    `We are looking for a ${experienceLevel} ${title} to join our ${department} team (${location} · ${type}). In this role, you will own key initiatives, partner closely with cross-functional stakeholders, and deliver reliable, high-impact outcomes using ${topSkills.slice(0, 4).join(", ")}.`;

  const responsibilities =
    Array.isArray(ai?.responsibilities) && ai.responsibilities.length
      ? ai.responsibilities
      : [
          `Design, build, and maintain core deliverables as a ${title} within the ${department} group.`,
          `Apply hands-on expertise in ${topSkills.slice(0, 3).join(", ")} to solve high-priority business problems.`,
          "Collaborate across product, design, and engineering stakeholders to scope milestones and ship on schedule.",
          "Participate in peer reviews, documentation, and continuous process improvement.",
          "Mentor teammates and uphold quality, security, and maintainability standards.",
        ];

  const requiredQualifications =
    Array.isArray(ai?.requiredQualifications) && ai.requiredQualifications.length
      ? ai.requiredQualifications
      : [
          `${experienceLevel} of relevant industry experience in a similar ${department} role.`,
          `Demonstrated proficiency in ${topSkills.join(", ")}.`,
          "Strong analytical thinking, structured communication, and ownership mindset.",
          "Bachelor's degree in a relevant field or equivalent practical experience.",
        ];

  const preferredSkills =
    Array.isArray(ai?.preferredSkills) && ai.preferredSkills.length
      ? ai.preferredSkills
      : [
          "Experience working in agile, fast-paced SaaS or product environments.",
          "Track record of driving measurable improvements in performance or reliability.",
          ...topSkills.slice(0, 2).map((s) => `Advanced production experience with ${s}`),
        ];

  const benefits =
    Array.isArray(ai?.benefits) && ai.benefits.length
      ? ai.benefits
      : [
          "Competitive compensation and performance-linked growth reviews",
          `Flexible ${type} work model (${location})`,
          "Health insurance coverage and learning & certification stipend",
          "Collaborative, transparent team culture",
        ];

  const formattedDescription = [
    `About the Role\n${summary}`,
    `Key Responsibilities\n${responsibilities.map((r) => `• ${r}`).join("\n")}`,
    `Required Qualifications\n${requiredQualifications.map((q) => `• ${q}`).join("\n")}`,
    `Preferred Skills\n${preferredSkills.map((p) => `• ${p}`).join("\n")}`,
    `Benefits & Perks\n${benefits.map((b) => `• ${b}`).join("\n")}`,
  ].join("\n\n");

  return {
    summary,
    responsibilities,
    requiredQualifications,
    preferredSkills,
    benefits,
    formattedDescription,
  };
}

export async function generateInterviewQuestions({
  role,
  experienceLevel = "Mid-Level",
  skills = [],
  round = "Technical Round",
}) {
  const skillList = splitSkills(skills);
  const primarySkill = skillList[0] || role;
  const secondarySkill = skillList[1] || "system architecture";

  const ai = await callStructuredAI(
    "You are an expert hiring panel lead. Generate structured interview questions in JSON with keys: technicalQuestions (string[]), hrQuestions (string[]), scenarioQuestions (string[]), problemSolvingQuestions (string[]), evaluationCriteria (string[]).",
    JSON.stringify({ role, experienceLevel, skills: skillList, round })
  );

  const technicalQuestions =
    Array.isArray(ai?.technicalQuestions) && ai.technicalQuestions.length
      ? ai.technicalQuestions
      : [
          `Walk through a complex production feature or project you built using ${primarySkill}. What trade-offs did you evaluate?`,
          `What are the most common performance bottlenecks in ${primarySkill}, and how do you diagnose and resolve them?`,
          `How do you structure testing, error handling, and observability when working with ${secondarySkill}?`,
          ...(skillList.slice(2, 4).map(
            (sk) =>
              `At a ${experienceLevel} level, how do you apply best practices in ${sk} across a multi-contributor codebase?`
          )),
        ];

  const hrQuestions =
    Array.isArray(ai?.hrQuestions) && ai.hrQuestions.length
      ? ai.hrQuestions
      : [
          `What motivates you about this ${role} opportunity, and what kind of team environment helps you do your best work?`,
          "Tell me about a time you received constructive feedback from a peer or manager and how you acted on it.",
          "Describe a situation where priorities shifted mid-sprint. How did you communicate and adapt?",
        ];

  const scenarioQuestions =
    Array.isArray(ai?.scenarioQuestions) && ai.scenarioQuestions.length
      ? ai.scenarioQuestions
      : [
          `During a ${round}, suppose a critical production workflow relying on ${primarySkill} starts degrading right before a release. How do you triage and communicate?`,
          `Imagine two stakeholders disagree on the scope and timeline for a ${role} deliverable. How do you align both sides?`,
          "A newly onboarded teammate is struggling with codebase conventions and repeatedly introduces regressions. How do you handle it?",
        ];

  const problemSolvingQuestions =
    Array.isArray(ai?.problemSolvingQuestions) && ai.problemSolvingQuestions.length
      ? ai.problemSolvingQuestions
      : [
          `Design an end-to-end solution for a core ${role} workflow involving ${primarySkill} and ${secondarySkill} that must scale 10x.`,
          "How would you debug an intermittent latency spike that only occurs under concurrent load?",
          "Given tight deadlines and technical debt, how do you decide what to refactor now versus defer cleanly?",
        ];

  const evaluationCriteria =
    Array.isArray(ai?.evaluationCriteria) && ai.evaluationCriteria.length
      ? ai.evaluationCriteria
      : [
          `Depth of practical knowledge in ${skillList.join(", ") || role} appropriate for ${experienceLevel}`,
          "Clarity of structured problem-solving and edge-case awareness",
          "Clear, empathetic communication and stakeholder alignment",
          "Ownership, adaptability, and collaboration mindset",
        ];

  return {
    technicalQuestions,
    hrQuestions,
    scenarioQuestions,
    problemSolvingQuestions,
    evaluationCriteria,
  };
}
