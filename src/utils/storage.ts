import { INITIAL_CANDIDATES, INITIAL_JOBS } from "../data/syntheticData";
import type { Candidate, JobOpening } from "../types";

const STORAGE_KEYS = {
  CANDIDATES: "talentmatch_ai_candidates_v1",
  JOBS: "talentmatch_ai_jobs_v1",
  SELECTED_JOB_ID: "talentmatch_ai_selected_job_v1",
};

export interface StorageProbeResult {
  persistent: boolean;
  reason?: string;
}

export function checkStorageAvailability(): StorageProbeResult {
  try {
    const testKey = "__talentmatch_storage_probe__";
    window.localStorage.setItem(testKey, "ok");
    window.localStorage.removeItem(testKey);
    return { persistent: true };
  } catch (err) {
    return {
      persistent: false,
      reason:
        err instanceof Error
          ? err.message
          : "Browser localStorage is blocked or unavailable in this session.",
    };
  }
}

export function loadPersistedState(): {
  candidates: Candidate[];
  jobs: JobOpening[];
  selectedJobId: string;
  storageAvailable: boolean;
} {
  const probe = checkStorageAvailability();
  if (!probe.persistent) {
    return {
      candidates: INITIAL_CANDIDATES,
      jobs: INITIAL_JOBS,
      selectedJobId: INITIAL_JOBS[0]?.id ?? "",
      storageAvailable: false,
    };
  }

  try {
    const rawCandidates = window.localStorage.getItem(STORAGE_KEYS.CANDIDATES);
    const rawJobs = window.localStorage.getItem(STORAGE_KEYS.JOBS);
    const rawSelectedJob = window.localStorage.getItem(STORAGE_KEYS.SELECTED_JOB_ID);

    const jobs: JobOpening[] = rawJobs ? (JSON.parse(rawJobs) as JobOpening[]) : INITIAL_JOBS;
    const candidates: Candidate[] = rawCandidates
      ? (JSON.parse(rawCandidates) as Candidate[])
      : INITIAL_CANDIDATES;

    if (!rawJobs) {
      window.localStorage.setItem(STORAGE_KEYS.JOBS, JSON.stringify(INITIAL_JOBS));
    }
    if (!rawCandidates) {
      window.localStorage.setItem(STORAGE_KEYS.CANDIDATES, JSON.stringify(INITIAL_CANDIDATES));
    }

    const validSelected =
      rawSelectedJob && jobs.some((j) => j.id === rawSelectedJob)
        ? rawSelectedJob
        : (jobs[0]?.id ?? "");

    return {
      candidates: Array.isArray(candidates) ? candidates : INITIAL_CANDIDATES,
      jobs: Array.isArray(jobs) && jobs.length > 0 ? jobs : INITIAL_JOBS,
      selectedJobId: validSelected,
      storageAvailable: true,
    };
  } catch {
    return {
      candidates: INITIAL_CANDIDATES,
      jobs: INITIAL_JOBS,
      selectedJobId: INITIAL_JOBS[0]?.id ?? "",
      storageAvailable: false,
    };
  }
}

export function saveCandidates(candidates: Candidate[]): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEYS.CANDIDATES, JSON.stringify(candidates));
    return true;
  } catch {
    return false;
  }
}

export function saveJobs(jobs: JobOpening[]): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEYS.JOBS, JSON.stringify(jobs));
    return true;
  } catch {
    return false;
  }
}

export function saveSelectedJobId(jobId: string): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEYS.SELECTED_JOB_ID, jobId);
    return true;
  } catch {
    return false;
  }
}

export function resetToSyntheticDemo(): {
  candidates: Candidate[];
  jobs: JobOpening[];
  selectedJobId: string;
} {
  const selectedJobId = INITIAL_JOBS[0]?.id ?? "";
  try {
    window.localStorage.setItem(STORAGE_KEYS.CANDIDATES, JSON.stringify(INITIAL_CANDIDATES));
    window.localStorage.setItem(STORAGE_KEYS.JOBS, JSON.stringify(INITIAL_JOBS));
    window.localStorage.setItem(STORAGE_KEYS.SELECTED_JOB_ID, selectedJobId);
  } catch {
    // Ignore if localStorage is unavailable; caller still updates state
  }
  return {
    candidates: INITIAL_CANDIDATES,
    jobs: INITIAL_JOBS,
    selectedJobId,
  };
}
