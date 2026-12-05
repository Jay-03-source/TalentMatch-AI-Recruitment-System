import type { Candidate, JobOpening, JobShortlistingReportRow, MatchBreakdown } from "../types";

const SKILL_ALIASES: Record<string, string> = {
  reactjs: "react",
  "react.js": "react",
  nodejs: "node.js",
  "node js": "node.js",
  postgres: "postgresql",
  "postgre sql": "postgresql",
  "rest api": "rest apis",
  restful: "rest apis",
  "restful apis": "rest apis",
  tailwindcss: "tailwind css",
  "ms excel": "excel",
  "microsoft excel": "excel",
  powerbi: "power bi",
  "power-bi": "power bi",
  ts: "typescript",
  js: "javascript",
  "stakeholder management": "stakeholder communication",
  "lms admin": "lms administration",
};

export function normalizeSkill(skill: string): string {
  const cleaned = skill.trim().toLowerCase().replace(/\s+/g, " ");
  return SKILL_ALIASES[cleaned] ?? cleaned;
}

function getDegreeTier(text: string): number {
  const lower = text.toLowerCase();
  if (!lower.trim()) return 0;
  if (/\b(ph\.?d|doctorate)\b/.test(lower)) return 4;
  if (/\b(master|m\.?tech|m\.?e\.?|mba|mca|m\.?sc|m\.?com|m\.?a\.?|pgdm)\b/.test(lower)) return 3;
  if (/\b(bachelor|b\.?tech|b\.?e\.?|bba|bca|b\.?sc|b\.?com|b\.?a\.?|bms|graduate)\b/.test(lower)) return 2;
  if (/\b(diploma|certificate|associate)\b/.test(lower)) return 1;
  return 1;
}

function extractDomainKeywords(text: string): string[] {
  const domains = [
    "computer science",
    "information technology",
    "software",
    "engineering",
    "human resources",
    "hr",
    "business administration",
    "management",
    "data science",
    "statistics",
    "analytics",
    "commerce",
    "finance",
    "education",
    "learning",
    "psychology",
    "mathematics",
  ];
  const lower = text.toLowerCase();
  return domains.filter((kw) => {
    if (kw === "hr") return /\bhr\b/.test(lower) || lower.includes("human resource");
    return lower.includes(kw);
  });
}

export function calculateMatchBreakdown(candidate: Candidate, job: JobOpening): MatchBreakdown {
  const candidateSkillSet = new Set(candidate.skills.map(normalizeSkill));
  const matchedSkills: string[] = [];
  const missingSkills: string[] = [];

  for (const reqSkill of job.requiredSkills) {
    const normalizedReq = normalizeSkill(reqSkill);
    if (candidateSkillSet.has(normalizedReq)) {
      matchedSkills.push(reqSkill);
    } else {
      missingSkills.push(reqSkill);
    }
  }

  // 1. Skill Alignment (60 points max)
  const totalRequired = job.requiredSkills.length;
  const skillScore =
    totalRequired === 0 ? 60 : Math.round((matchedSkills.length / totalRequired) * 60);

  // 2. Experience Alignment (25 points max)
  const candExp = Math.max(0, Number(candidate.experienceYears) || 0);
  const minExp = Math.max(0, Number(job.minExperienceYears) || 0);
  let experienceScore = 25;
  let experienceComparison = "";

  if (minExp === 0) {
    experienceScore = 25;
    experienceComparison = `Meets baseline (${candExp} yrs; no minimum specified)`;
  } else if (candExp >= minExp) {
    experienceScore = 25;
    const surplus = Math.round((candExp - minExp) * 10) / 10;
    experienceComparison =
      surplus > 0
        ? `Exceeds minimum by ${surplus} yrs (${candExp} vs ${minExp} yrs)`
        : `Meets exact minimum (${candExp} vs ${minExp} yrs)`;
  } else {
    experienceScore = Math.round((candExp / minExp) * 25);
    const gap = Math.round((minExp - candExp) * 10) / 10;
    experienceComparison = `${gap} yrs below minimum (${candExp} vs ${minExp} yrs)`;
  }

  // 3. Qualification Alignment (15 points max)
  const candEdu = (candidate.education || "").trim();
  const jobQual = (job.qualification || "").trim();
  let qualificationScore = 0;
  let qualificationComparison = "";

  if (!candEdu) {
    qualificationScore = 0;
    qualificationComparison = "Education details missing — requires recruiter verification";
  } else {
    const candTier = getDegreeTier(candEdu);
    const reqTier = getDegreeTier(jobQual);
    const candDomains = extractDomainKeywords(candEdu);
    const jobDomains = extractDomainKeywords(jobQual);
    const domainOverlap = candDomains.some((d) => jobDomains.includes(d));
    const tierMet = reqTier === 0 || candTier >= reqTier;

    if (tierMet && domainOverlap) {
      qualificationScore = 15;
      qualificationComparison = "Aligned degree level and academic specialization";
    } else if (tierMet || domainOverlap) {
      qualificationScore = 11;
      qualificationComparison = tierMet
        ? "Meets degree level; adjacent academic discipline"
        : "Relevant domain background; degree tier differs from target";
    } else {
      qualificationScore = 6;
      qualificationComparison = "Holds formal education in an unrelated discipline";
    }
  }

  const totalScore = Math.min(100, skillScore + experienceScore + qualificationScore);

  const explanationSummary =
    `Skills: ${matchedSkills.length}/${totalRequired} matched (${skillScore}/60 pts) · ` +
    `Experience: ${candExp} vs ${minExp} yrs min (${experienceScore}/25 pts) · ` +
    `Qualification: ${qualificationScore}/15 pts.`;

  return {
    candidateId: candidate.id,
    jobId: job.id,
    totalScore,
    skillScore,
    experienceScore,
    qualificationScore,
    matchedSkills,
    missingSkills,
    experienceComparison,
    qualificationComparison,
    explanationSummary,
  };
}

export function computeJobShortlistingReport(
  jobs: JobOpening[],
  candidates: Candidate[]
): JobShortlistingReportRow[] {
  return jobs.map((job) => {
    const applicants = candidates.filter((c) => c.appliedJobId === job.id);
    const totalApplications = applicants.length;
    const newCount = applicants.filter((c) => c.status === "New").length;
    const screenedCount = applicants.filter((c) => c.status === "Screened").length;
    const shortlistedCount = applicants.filter((c) => c.status === "Shortlisted").length;
    const onHoldCount = applicants.filter((c) => c.status === "On Hold").length;
    const rejectedCount = applicants.filter((c) => c.status === "Rejected").length;
    const shortlistRate =
      totalApplications > 0 ? Math.round((shortlistedCount / totalApplications) * 100) : 0;

    return {
      job,
      totalApplications,
      newCount,
      screenedCount,
      shortlistedCount,
      onHoldCount,
      rejectedCount,
      shortlistRate,
    };
  });
}
