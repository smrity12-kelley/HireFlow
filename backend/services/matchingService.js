function normalizeToken(str = "") {
  return String(str).trim().toLowerCase().replace(/\.js$/i, "js");
}

function parseYears(str = "") {
  const m = String(str).match(/(\d+(?:\.\d+)?)/);
  return m ? parseFloat(m[1]) : null;
}

function extractKeywords(text = "") {
  const stop = new Set([
    "with",
    "that",
    "this",
    "from",
    "have",
    "will",
    "your",
    "role",
    "team",
    "work",
    "years",
    "experience",
    "required",
    "strong",
    "good",
    "build",
    "using",
    "and",
    "the",
    "for",
  ]);
  return Array.from(
    new Set(
      String(text)
        .toLowerCase()
        .replace(/[^a-z0-9+#.\s]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length >= 3 && !stop.has(w))
    )
  );
}

/**
 * Transparent, bias-free candidate-job matching engine.
 * Evaluates ONLY job-relevant qualifications: skills, experience, education, and projects.
 */
export function scoreCandidateForJob(candidate, job) {
  const jobSkills = Array.isArray(job.skills) ? job.skills : [];
  const candSkills = Array.isArray(candidate.skills) ? candidate.skills : [];

  const candCorpus = [
    ...candSkills,
    candidate.experience || "",
    ...(candidate.projects || []),
    ...(candidate.certifications || []),
  ]
    .join(" ")
    .toLowerCase();

  const candSkillMap = new Map(
    candSkills.map((s) => [normalizeToken(s), s])
  );

  // 1. Skills Match (55%)
  const matchedSkills = [];
  const missingSkills = [];

  if (jobSkills.length > 0) {
    for (const js of jobSkills) {
      const norm = normalizeToken(js);
      if (candSkillMap.has(norm) || candCorpus.includes(js.toLowerCase())) {
        matchedSkills.push(js);
      } else {
        missingSkills.push(js);
      }
    }
  }

  const skillsRatio =
    jobSkills.length > 0
      ? matchedSkills.length / jobSkills.length
      : candSkills.length > 0
      ? 0.65
      : 0.3;
  const skillsScore = Math.round(skillsRatio * 100);

  // 2. Experience Match (25%)
  const reqYears = parseYears(job.experience);
  const candYears = parseYears(candidate.experience);
  let experienceRatio = 0.5;
  if (reqYears !== null && candYears !== null) {
    experienceRatio = candYears >= reqYears ? 1 : Math.max(0.2, candYears / reqYears);
  } else if (candYears !== null) {
    experienceRatio = 0.8;
  } else if (candidate.experience) {
    experienceRatio = 0.65;
  } else {
    experienceRatio = 0.25;
  }

  // Boost slightly if job title terms appear in candidate experience
  const titleWords = extractKeywords(job.title);
  const expTextLower = (candidate.experience || "").toLowerCase();
  if (titleWords.some((w) => expTextLower.includes(w))) {
    experienceRatio = Math.min(1, experienceRatio + 0.15);
  }
  const experienceScore = Math.round(experienceRatio * 100);

  // 3. Education Match (10%)
  const jobDescLower = `${job.title || ""} ${job.description || ""}`.toLowerCase();
  const candEduLower = (candidate.education || "").toLowerCase();
  const eduKeywords = ["b.tech", "b.e", "bachelor", "master", "m.tech", "mca", "bca", "mba", "degree", "computer science"];
  const jobMentionsEdu = eduKeywords.some((k) => jobDescLower.includes(k));
  let educationScore = 50;
  if (candEduLower) {
    if (!jobMentionsEdu) {
      educationScore = 85;
    } else if (eduKeywords.some((k) => candEduLower.includes(k))) {
      educationScore = 100;
    } else {
      educationScore = 65;
    }
  } else {
    educationScore = jobMentionsEdu ? 20 : 40;
  }

  // 4. Relevant Projects & Domain Overlap (10%)
  const jobKeywords = extractKeywords(`${job.title} ${job.description} ${jobSkills.join(" ")}`);
  const projectText = [
    ...(candidate.projects || []),
    ...(candidate.certifications || []),
    candidate.experience || "",
  ]
    .join(" ")
    .toLowerCase();
  const projectKeywords = extractKeywords(projectText);
  const overlapCount = jobKeywords.filter((k) => projectKeywords.includes(k)).length;
  const projectScore =
    projectKeywords.length === 0
      ? 30
      : Math.min(100, Math.round((overlapCount / Math.max(4, Math.min(10, jobKeywords.length))) * 100));

  const totalScore = Math.min(
    100,
    Math.round(
      skillsScore * 0.55 +
        experienceScore * 0.25 +
        educationScore * 0.1 +
        projectScore * 0.1
    )
  );

  const relevantExperience =
    candidate.experience ||
    (Array.isArray(candidate.projects) && candidate.projects.length
      ? candidate.projects[0]
      : "Not specified on profile");

  const explanationParts = [];
  if (jobSkills.length > 0) {
    explanationParts.push(
      `Matched ${matchedSkills.length} of ${jobSkills.length} required skills`
    );
  }
  if (candYears !== null && reqYears !== null) {
    explanationParts.push(
      `${candYears} yrs experience vs ${reqYears} yrs target`
    );
  } else if (candidate.experience) {
    explanationParts.push(`Experience noted: ${candidate.experience}`);
  }
  if (candidate.education) {
    explanationParts.push(`Education: ${candidate.education}`);
  }

  return {
    score: totalScore,
    breakdown: {
      skillsScore,
      experienceScore,
      educationScore,
      projectScore,
    },
    criteria: {
      skillsWeight: "55%",
      experienceWeight: "25%",
      educationWeight: "10%",
      projectsWeight: "10%",
    },
    matchedSkills,
    missingSkills,
    relevantExperience,
    explanation:
      explanationParts.join(" · ") ||
      "Evaluated on available profile skills and background.",
  };
}
