import { createRequire } from "module";
import mammoth from "mammoth";
import { callStructuredAI } from "./aiProvider.js";

const require = createRequire(import.meta.url);
const pdfParse = require("pdf-parse/lib/pdf-parse.js");

const KNOWN_SKILLS = [
  "JavaScript",
  "TypeScript",
  "React",
  "React.js",
  "Next.js",
  "Vue.js",
  "Angular",
  "Node.js",
  "Express",
  "Express.js",
  "Python",
  "Django",
  "Flask",
  "FastAPI",
  "Java",
  "Spring Boot",
  "C++",
  "C#",
  ".NET",
  "Go",
  "Rust",
  "Ruby",
  "PHP",
  "HTML",
  "CSS",
  "Tailwind CSS",
  "Bootstrap",
  "Redux",
  "GraphQL",
  "REST API",
  "MongoDB",
  "PostgreSQL",
  "MySQL",
  "Redis",
  "SQL",
  "Firebase",
  "AWS",
  "Azure",
  "GCP",
  "Docker",
  "Kubernetes",
  "Terraform",
  "CI/CD",
  "Git",
  "GitHub",
  "Linux",
  "Figma",
  "UI/UX",
  "Design Systems",
  "Product Management",
  "Agile",
  "Scrum",
  "Jira",
  "Machine Learning",
  "Deep Learning",
  "TensorFlow",
  "PyTorch",
  "NLP",
  "LLM",
  "Data Analysis",
  "Pandas",
  "NumPy",
  "Power BI",
  "Tableau",
  "Excel",
  "Jest",
  "Cypress",
  "Playwright",
  "Selenium",
  "Microservices",
  "WebSockets",
  "OAuth",
  "JWT",
];

const escapeRx = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export async function extractTextFromResume(buffer, originalname = "", mimetype = "") {
  const lower = originalname.toLowerCase();
  const isPdf =
    lower.endsWith(".pdf") || mimetype === "application/pdf";
  const isDocx =
    lower.endsWith(".docx") ||
    mimetype ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

  if (!isPdf && !isDocx) {
    throw new Error("Unsupported file format. Please upload a PDF or DOCX resume.");
  }

  if (isPdf) {
    const data = await pdfParse(buffer);
    return (data?.text || "").trim();
  }

  const result = await mammoth.extractRawText({ buffer });
  return (result?.value || "").trim();
}

function sliceSection(lines, startHeaders, stopHeaders) {
  const startIdx = lines.findIndex((l) =>
    startHeaders.some((h) =>
      new RegExp(`^(${h})\\s*:?$`, "i").test(l.replace(/[-•|]/g, "").trim())
    )
  );
  if (startIdx === -1) return [];

  const collected = [];
  for (let i = startIdx + 1; i < lines.length; i++) {
    const clean = lines[i].replace(/[-•|]/g, "").trim();
    if (
      stopHeaders.some((h) =>
        new RegExp(`^(${h})\\s*:?$`, "i").test(clean)
      )
    ) {
      break;
    }
    collected.push(lines[i]);
  }
  return collected;
}

const ALL_SECTION_HEADERS = [
  "summary",
  "profile",
  "objective",
  "about",
  "skills",
  "technical skills",
  "core competencies",
  "experience",
  "work experience",
  "employment",
  "professional experience",
  "education",
  "academic background",
  "projects",
  "key projects",
  "personal projects",
  "certifications",
  "certificates",
  "licenses",
  "achievements",
  "awards",
  "languages",
];

export async function parseResumeText(rawText) {
  const text = (rawText || "").replace(/\r/g, "");
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  // Email & Phone (only from actual text)
  const emailMatch = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const email = emailMatch ? emailMatch[0] : "";

  const phoneMatch = text.match(
    /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3,5}\)?[\s.-]?)?\d{3,5}[\s.-]?\d{4,5}/
  );
  const phone =
    phoneMatch && phoneMatch[0].replace(/\D/g, "").length >= 10
      ? phoneMatch[0].trim()
      : "";

  // Name heuristic: top 5 lines excluding email/phone/links/section headers
  let name = "";
  for (const line of lines.slice(0, 6)) {
    const clean = line.replace(/[^a-zA-Z\s.'-]/g, "").trim();
    if (
      clean.length >= 3 &&
      clean.length <= 50 &&
      !line.includes("@") &&
      !/http|linkedin|github|resume|curriculum/i.test(line) &&
      !/\d{4}/.test(line) &&
      clean.split(/\s+/).length <= 5
    ) {
      name = clean;
      break;
    }
  }

  // Skills: lexicon match + Skills section tokens
  const skillSet = new Set();
  for (const sk of KNOWN_SKILLS) {
    const rx = new RegExp(`(^|[^a-zA-Z0-9+#.])${escapeRx(sk)}($|[^a-zA-Z0-9+#.])`, "i");
    if (rx.test(text)) {
      skillSet.add(sk);
    }
  }

  const skillSectionLines = sliceSection(
    lines,
    ["skills", "technical skills", "core competencies"],
    ALL_SECTION_HEADERS
  );
  skillSectionLines.forEach((line) => {
    line
      .split(/[,|•·/]/)
      .map((t) => t.replace(/^[^:]+:/, "").trim())
      .filter((t) => t.length >= 2 && t.length <= 32)
      .forEach((t) => {
        if (!/^(and|or|with|tools|languages|frameworks)$/i.test(t)) {
          skillSet.add(t);
        }
      });
  });

  // Education
  const eduSection = sliceSection(
    lines,
    ["education", "academic background"],
    ALL_SECTION_HEADERS
  );
  const eduFallback = lines.filter((l) =>
    /\b(B\.?Tech|M\.?Tech|B\.?E\.?|M\.?E\.?|B\.?Sc|M\.?Sc|BCA|MCA|MBA|Ph\.?D|Bachelor|Master|University|Institute of Technology)\b/i.test(
      l
    )
  );
  const educationLines = eduSection.length ? eduSection : eduFallback;
  const education = educationLines.slice(0, 3).join(" · ");

  // Experience & Companies
  const expSection = sliceSection(
    lines,
    ["experience", "work experience", "employment", "professional experience"],
    ALL_SECTION_HEADERS
  );
  const yearsMatch = text.match(/\b(\d{1,2}\+?)\s*(?:years?|yrs?)\b/i);
  let experience = "";
  if (yearsMatch && expSection.length) {
    experience = `${yearsMatch[1]} years — ${expSection.slice(0, 2).join(" | ")}`;
  } else if (yearsMatch) {
    experience = `${yearsMatch[1]} years`;
  } else if (expSection.length) {
    experience = expSection.slice(0, 3).join(" | ");
  }

  const companies = [];
  const companyRx =
    /\b([A-Z][A-Za-z0-9&.\s]{1,35}(?:Pvt\.?\s*Ltd\.?|Ltd\.?|Inc\.?|LLC|Technologies|Solutions|Systems|Labs|Software|Corp\.?|Consulting|Studio))\b/g;
  const expText = expSection.join("\n") || text;
  let cm;
  while ((cm = companyRx.exec(expText)) !== null) {
    const comp = cm[1].trim();
    if (!companies.includes(comp) && companies.length < 6) {
      companies.push(comp);
    }
  }
  // Also extract "at <Company>" patterns in experience section
  expSection.forEach((line) => {
    const atMatch = line.match(/\bat\s+([A-Z][A-Za-z0-9&.\s]{2,30})/);
    if (atMatch) {
      const comp = atMatch[1].trim();
      if (!companies.includes(comp) && companies.length < 6) {
        companies.push(comp);
      }
    }
  });

  // Projects
  const projSection = sliceSection(
    lines,
    ["projects", "key projects", "personal projects"],
    ALL_SECTION_HEADERS
  );
  const projects = projSection
    .filter((l) => l.length > 5)
    .slice(0, 6);

  // Certifications
  const certSection = sliceSection(
    lines,
    ["certifications", "certificates", "licenses"],
    ALL_SECTION_HEADERS
  );
  const certifications = certSection
    .filter((l) => l.length > 4)
    .slice(0, 6);

  const deterministic = {
    name,
    email,
    phone,
    skills: Array.from(skillSet).slice(0, 25),
    education,
    experience,
    companies,
    projects,
    certifications,
  };

  // Optional AI enrichment (strictly bounded to facts in rawText)
  const aiResult = await callStructuredAI(
    "You are an accurate ATS resume parser. Extract ONLY facts explicitly present in the resume text. Never invent or guess missing fields; return empty string or empty array when absent. Return JSON with keys: name, email, phone, skills (string[]), education (string), experience (string), companies (string[]), projects (string[]), certifications (string[]).",
    `Resume text:\n${text.slice(0, 9000)}`
  );

  if (aiResult && typeof aiResult === "object") {
    return {
      name: aiResult.name || deterministic.name,
      email: aiResult.email || deterministic.email,
      phone: aiResult.phone || deterministic.phone,
      skills:
        Array.isArray(aiResult.skills) && aiResult.skills.length
          ? Array.from(new Set([...aiResult.skills, ...deterministic.skills])).slice(0, 25)
          : deterministic.skills,
      education: aiResult.education || deterministic.education,
      experience: aiResult.experience || deterministic.experience,
      companies:
        Array.isArray(aiResult.companies) && aiResult.companies.length
          ? aiResult.companies
          : deterministic.companies,
      projects:
        Array.isArray(aiResult.projects) && aiResult.projects.length
          ? aiResult.projects
          : deterministic.projects,
      certifications:
        Array.isArray(aiResult.certifications) && aiResult.certifications.length
          ? aiResult.certifications
          : deterministic.certifications,
    };
  }

  return deterministic;
}
