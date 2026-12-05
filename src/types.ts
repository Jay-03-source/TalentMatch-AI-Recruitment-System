export type ApplicationStatus = 'New' | 'Screened' | 'Shortlisted' | 'On Hold' | 'Rejected';

export type JobStatus = 'Open' | 'Paused' | 'Closed';

export type CandidateSource = 'Synthetic Demo' | 'Manual Entry' | 'AI Resume Screening';

export type NavSection =
  | 'dashboard'
  | 'candidates'
  | 'jobs'
  | 'screening'
  | 'matching'
  | 'reports';

export interface Candidate {
  id: string;
  name: string;
  email: string;
  phone: string;
  education: string;
  experienceYears: number;
  experienceSummary: string;
  skills: string[];
  status: ApplicationStatus;
  appliedJobId: string;
  source: CandidateSource;
  aiExtracted: boolean;
  recruiterVerified: boolean;
  verificationNotes?: string;
  resumeText?: string;
  createdAt: string;
  updatedAt: string;
}

export interface JobOpening {
  id: string;
  title: string;
  department: string;
  location: string;
  description: string;
  requiredSkills: string[];
  qualification: string;
  minExperienceYears: number;
  status: JobStatus;
  createdAt: string;
}

export interface MatchBreakdown {
  candidateId: string;
  jobId: string;
  totalScore: number; // 0 to 100
  skillScore: number; // 0 to 60
  experienceScore: number; // 0 to 25
  qualificationScore: number; // 0 to 15
  matchedSkills: string[];
  missingSkills: string[];
  experienceComparison: string;
  qualificationComparison: string;
  explanationSummary: string;
}

export interface ExtractedResumeDraft {
  name: string;
  email: string;
  phone: string;
  education: string;
  experienceYears: number | null;
  experienceSummary: string;
  skills: string[];
  missingFields: string[];
  extractionNotes: string;
}

export interface JobShortlistingReportRow {
  job: JobOpening;
  totalApplications: number;
  newCount: number;
  screenedCount: number;
  shortlistedCount: number;
  onHoldCount: number;
  rejectedCount: number;
  shortlistRate: number;
}
