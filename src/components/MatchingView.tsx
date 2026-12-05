import { useEffect, useMemo, useState } from "react";
import {
  Check,
  CheckCircle2,
  Clock,
  Info,
  Search,
  X,
  XCircle,
} from "lucide-react";
import type { ApplicationStatus, Candidate, JobOpening } from "../types";
import { calculateMatchBreakdown } from "../utils/matching";
import { ApplicationStatusBadge } from "./StatusBadge";

interface MatchingViewProps {
  candidates: Candidate[];
  jobs: JobOpening[];
  selectedJobId: string;
  focusedCandidateId: string | null;
  onSelectJobId: (jobId: string) => void;
  onFocusCandidate: (candidateId: string | null) => void;
  onUpdateStatus: (candidateId: string, status: ApplicationStatus) => void;
}

export function MatchingView({
  candidates,
  jobs,
  selectedJobId,
  focusedCandidateId,
  onSelectJobId,
  onFocusCandidate,
  onUpdateStatus,
}: MatchingViewProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [applicantScope, setApplicantScope] = useState<"assigned" | "all">("all");
  const [statusFilter, setStatusFilter] = useState<"All" | ApplicationStatus>("All");

  const activeJob = useMemo(
    () => jobs.find((j) => j.id === selectedJobId) ?? jobs[0] ?? null,
    [jobs, selectedJobId]
  );

  const rankedMatches = useMemo(() => {
    if (!activeJob) return [];
    const q = searchQuery.trim().toLowerCase();

    return candidates
      .filter((c) => (applicantScope === "assigned" ? c.appliedJobId === activeJob.id : true))
      .filter((c) => (statusFilter === "All" ? true : c.status === statusFilter))
      .filter((c) => {
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          c.education.toLowerCase().includes(q) ||
          c.skills.some((s) => s.toLowerCase().includes(q))
        );
      })
      .map((candidate) => ({
        candidate,
        breakdown: calculateMatchBreakdown(candidate, activeJob),
      }))
      .sort((a, b) => b.breakdown.totalScore - a.breakdown.totalScore);
  }, [activeJob, candidates, applicantScope, statusFilter, searchQuery]);

  useEffect(() => {
    if (rankedMatches.length === 0) {
      if (focusedCandidateId !== null) onFocusCandidate(null);
      return;
    }
    const stillVisible = rankedMatches.some((r) => r.candidate.id === focusedCandidateId);
    if (!stillVisible) {
      onFocusCandidate(rankedMatches[0].candidate.id);
    }
  }, [rankedMatches, focusedCandidateId, onFocusCandidate]);

  const activeDetail = useMemo(() => {
    if (!focusedCandidateId) return rankedMatches[0] ?? null;
    return (
      rankedMatches.find((r) => r.candidate.id === focusedCandidateId) ?? rankedMatches[0] ?? null
    );
  }, [rankedMatches, focusedCandidateId]);

  if (!activeJob) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
        Create at least one job opening in Job Management to run candidate compatibility matching.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Decision Support Notice & Job Selector */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <label htmlFor="matching-job-select" className="block text-xs font-semibold text-slate-600">
              Selected Job Opening for Matching
            </label>
            <select
              id="matching-job-select"
              value={activeJob.id}
              onChange={(e) => onSelectJobId(e.target.value)}
              className="w-full sm:w-96 rounded-lg border border-blue-200 bg-blue-50/40 px-3 py-2 text-sm font-semibold text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
            >
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.title} ({j.id} · Min {j.minExperienceYears} yrs)
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setApplicantScope("all")}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  applicantScope === "all"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Evaluate All Candidates
              </button>
              <button
                type="button"
                onClick={() => setApplicantScope("assigned")}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  applicantScope === "assigned"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Job Applicants Only
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-start gap-2.5 rounded-lg border border-blue-200 bg-blue-50/60 px-3.5 py-2.5 text-xs text-slate-700">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
          <p>
            <span className="font-semibold text-slate-900">Decision-Support Indicator Only:</span>{" "}
            Compatibility scores (0–100) combine required skill match (60 pts), experience comparison (25 pts), and qualification alignment (15 pts). Scores assist human review and never auto-select or auto-reject candidates.
          </p>
        </div>
      </div>

      {/* Master-Detail Matching Workspace */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: Ranked Candidates List */}
        <section className="rounded-xl border border-slate-200 bg-white xl:col-span-7 overflow-hidden">
          <div className="border-b border-slate-200 p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter ranked candidates by name or skill..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-3 text-xs text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
              />
            </div>

            <select
              aria-label="Filter matching list by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as "All" | ApplicationStatus)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="All">All Statuses</option>
              <option value="New">New</option>
              <option value="Screened">Screened</option>
              <option value="Shortlisted">Shortlisted</option>
              <option value="On Hold">On Hold</option>
              <option value="Rejected">Rejected</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-3">Candidate</th>
                  <th className="px-3 py-3 text-right">Score</th>
                  <th className="px-3 py-3 text-right">Skills</th>
                  <th className="px-3 py-3 text-right">Exp</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rankedMatches.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-10 text-center text-xs text-slate-500">
                      No candidates match the current filter.
                    </td>
                  </tr>
                ) : (
                  rankedMatches.map(({ candidate, breakdown }) => {
                    const isFocused = activeDetail?.candidate.id === candidate.id;
                    const scoreColor =
                      breakdown.totalScore >= 75
                        ? "text-emerald-700"
                        : breakdown.totalScore >= 50
                        ? "text-blue-700"
                        : "text-amber-700";

                    return (
                      <tr
                        key={candidate.id}
                        onClick={() => onFocusCandidate(candidate.id)}
                        className={`cursor-pointer transition-colors ${
                          isFocused ? "bg-blue-50/80" : "hover:bg-slate-50"
                        }`}
                      >
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">{candidate.name}</div>
                          <div className="text-xs text-slate-500">
                            {candidate.appliedJobId === activeJob.id
                              ? "Direct Applicant"
                              : `Applied: ${candidate.appliedJobId}`}
                          </div>
                        </td>
                        <td className={`px-3 py-3 text-right font-mono text-sm font-semibold tabular-nums ${scoreColor}`}>
                          {breakdown.totalScore}/100
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-xs text-slate-700 tabular-nums">
                          {breakdown.matchedSkills.length}/{activeJob.requiredSkills.length}
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-xs text-slate-700 tabular-nums">
                          {candidate.experienceYears}y
                        </td>
                        <td className="px-4 py-3">
                          <ApplicationStatusBadge status={candidate.status} />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Right: Transparent Match Explanation Panel */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 xl:col-span-5">
          {!activeDetail ? (
            <div className="py-16 text-center text-sm text-slate-500">
              Select a candidate from the ranked list to inspect compatibility breakdown.
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <div className="text-xs font-mono text-slate-500">
                    {activeDetail.candidate.id} · Evaluating for {activeJob.id}
                  </div>
                  <h3 className="mt-0.5 text-lg font-semibold text-slate-900">
                    {activeDetail.candidate.name}
                  </h3>
                  <div className="mt-1 text-xs text-slate-500">
                    {activeDetail.candidate.email} · {activeDetail.candidate.phone}
                  </div>
                </div>
                <ApplicationStatusBadge status={activeDetail.candidate.status} />
              </div>

              {/* Indicative Score Summary */}
              <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-4">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-semibold text-slate-700">
                    Indicative Compatibility Score
                  </span>
                  <span className="font-mono text-2xl font-bold text-blue-700 tabular-nums">
                    {activeDetail.breakdown.totalScore} / 100
                  </span>
                </div>
                <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-md bg-white border border-blue-100">
                  <div
                    className="h-full bg-blue-600 transition-all duration-200"
                    style={{ width: `${activeDetail.breakdown.totalScore}%` }}
                  />
                </div>
                <p className="mt-2.5 text-xs leading-relaxed text-slate-600 font-mono">
                  {activeDetail.breakdown.explanationSummary}
                </p>
              </div>

              {/* Skills Comparison */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold text-slate-800">
                    Skills Alignment ({activeDetail.breakdown.skillScore} / 60 pts)
                  </h4>
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    {activeDetail.breakdown.matchedSkills.length} of{" "}
                    {activeJob.requiredSkills.length} required
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-3">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Matched Skills</span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {activeDetail.breakdown.matchedSkills.length === 0 ? (
                        <span className="text-xs text-slate-500">None matched</span>
                      ) : (
                        activeDetail.breakdown.matchedSkills.map((skill) => (
                          <span
                            key={skill}
                            className="rounded border border-emerald-200 bg-white px-2 py-0.5 text-xs font-medium text-emerald-800"
                          >
                            {skill}
                          </span>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="rounded-lg border border-rose-200 bg-rose-50/40 p-3">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-800">
                      <XCircle className="h-3.5 w-3.5" />
                      <span>Missing Skills</span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {activeDetail.breakdown.missingSkills.length === 0 ? (
                        <span className="text-xs text-emerald-700 font-medium">No skill gaps</span>
                      ) : (
                        activeDetail.breakdown.missingSkills.map((skill) => (
                          <span
                            key={skill}
                            className="rounded border border-rose-200 bg-white px-2 py-0.5 text-xs font-medium text-rose-800"
                          >
                            {skill}
                          </span>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Experience & Qualification Comparison */}
              <div className="space-y-3 border-t border-slate-100 pt-4">
                <div className="rounded-lg border border-slate-200 p-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800">Experience Comparison</span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {activeDetail.breakdown.experienceScore} / 25 pts
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    {activeDetail.breakdown.experienceComparison}
                  </p>
                  {activeDetail.candidate.experienceSummary && (
                    <p className="mt-1 text-xs text-slate-500">
                      Candidate summary: {activeDetail.candidate.experienceSummary}
                    </p>
                  )}
                </div>

                <div className="rounded-lg border border-slate-200 p-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800">Qualification Comparison</span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {activeDetail.breakdown.qualificationScore} / 15 pts
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    {activeDetail.breakdown.qualificationComparison}
                  </p>
                  <div className="mt-1.5 space-y-0.5 text-xs text-slate-500">
                    <div>
                      <span className="font-medium text-slate-700">Candidate:</span>{" "}
                      {activeDetail.candidate.education || "Not provided"}
                    </div>
                    <div>
                      <span className="font-medium text-slate-700">Required:</span>{" "}
                      {activeJob.qualification}
                    </div>
                  </div>
                </div>
              </div>

              {/* Manual Recruiter Decision Controls */}
              <div className="border-t border-slate-100 pt-4">
                <div className="text-xs font-semibold text-slate-700 mb-2">
                  Recruiter Decision (Human Review)
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => onUpdateStatus(activeDetail.candidate.id, "Shortlisted")}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                      activeDetail.candidate.status === "Shortlisted"
                        ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                        : "border-slate-200 bg-white text-slate-700 hover:border-emerald-300 hover:bg-emerald-50"
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Shortlist</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateStatus(activeDetail.candidate.id, "On Hold")}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                      activeDetail.candidate.status === "On Hold"
                        ? "border-amber-300 bg-amber-50 text-amber-800"
                        : "border-slate-200 bg-white text-slate-700 hover:border-amber-300 hover:bg-amber-50"
                    }`}
                  >
                    <Clock className="h-3.5 w-3.5" />
                    <span>Hold</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateStatus(activeDetail.candidate.id, "Rejected")}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                      activeDetail.candidate.status === "Rejected"
                        ? "border-rose-300 bg-rose-50 text-rose-800"
                        : "border-slate-200 bg-white text-slate-700 hover:border-rose-300 hover:bg-rose-50"
                    }`}
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>Reject</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
