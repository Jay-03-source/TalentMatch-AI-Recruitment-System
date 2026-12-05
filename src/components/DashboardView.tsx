import { useMemo, useState } from "react";
import {
  Briefcase,
  Check,
  Clock,
  FileCheck2,
  SlidersHorizontal,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import type { ApplicationStatus, Candidate, JobOpening, NavSection } from "../types";
import { calculateMatchBreakdown, computeJobShortlistingReport } from "../utils/matching";
import { ApplicationStatusBadge } from "./StatusBadge";

interface DashboardViewProps {
  candidates: Candidate[];
  jobs: JobOpening[];
  onUpdateStatus: (candidateId: string, status: ApplicationStatus) => void;
  onNavigate: (section: NavSection) => void;
  onInspectMatch: (candidateId: string, jobId: string) => void;
}

const STATUS_TABS: Array<"All" | ApplicationStatus> = [
  "All",
  "New",
  "Screened",
  "Shortlisted",
  "On Hold",
  "Rejected",
];

export function DashboardView({
  candidates,
  jobs,
  onUpdateStatus,
  onNavigate,
  onInspectMatch,
}: DashboardViewProps) {
  const [statusFilter, setStatusFilter] = useState<"All" | ApplicationStatus>("All");
  const [jobFilter, setJobFilter] = useState<string>("all");

  const jobMap = useMemo(() => {
    const map = new Map<string, JobOpening>();
    for (const j of jobs) map.set(j.id, j);
    return map;
  }, [jobs]);

  const metrics = useMemo(() => {
    const totalCandidates = candidates.length;
    const activeJobs = jobs.filter((j) => j.status === "Open").length;
    const screenedCandidates = candidates.filter((c) => c.status !== "New").length;
    const inScreenedStage = candidates.filter((c) => c.status === "Screened").length;
    const shortlistedCandidates = candidates.filter((c) => c.status === "Shortlisted").length;
    const onHoldCandidates = candidates.filter((c) => c.status === "On Hold").length;
    const rejectedCandidates = candidates.filter((c) => c.status === "Rejected").length;
    const newCandidates = candidates.filter((c) => c.status === "New").length;
    const shortlistRate =
      totalCandidates > 0 ? Math.round((shortlistedCandidates / totalCandidates) * 100) : 0;

    return {
      totalCandidates,
      activeJobs,
      screenedCandidates,
      inScreenedStage,
      shortlistedCandidates,
      onHoldCandidates,
      rejectedCandidates,
      newCandidates,
      shortlistRate,
    };
  }, [candidates, jobs]);

  const statusDistribution = useMemo(() => {
    const total = Math.max(1, candidates.length);
    return [
      { label: "New", count: metrics.newCandidates, color: "bg-sky-500", pct: Math.round((metrics.newCandidates / total) * 100) },
      { label: "Screened", count: metrics.inScreenedStage, color: "bg-blue-600", pct: Math.round((metrics.inScreenedStage / total) * 100) },
      { label: "Shortlisted", count: metrics.shortlistedCandidates, color: "bg-emerald-600", pct: Math.round((metrics.shortlistedCandidates / total) * 100) },
      { label: "On Hold", count: metrics.onHoldCandidates, color: "bg-amber-500", pct: Math.round((metrics.onHoldCandidates / total) * 100) },
      { label: "Rejected", count: metrics.rejectedCandidates, color: "bg-rose-500", pct: Math.round((metrics.rejectedCandidates / total) * 100) },
    ];
  }, [candidates.length, metrics]);

  const jobReportRows = useMemo(() => computeJobShortlistingReport(jobs, candidates), [jobs, candidates]);

  const queueRows = useMemo(() => {
    return candidates
      .filter((c) => (statusFilter === "All" ? true : c.status === statusFilter))
      .filter((c) => (jobFilter === "all" ? true : c.appliedJobId === jobFilter))
      .map((candidate) => {
        const job = jobMap.get(candidate.appliedJobId);
        const match = job ? calculateMatchBreakdown(candidate, job) : null;
        return { candidate, job, match };
      })
      .sort((a, b) => (b.match?.totalScore ?? 0) - (a.match?.totalScore ?? 0));
  }, [candidates, statusFilter, jobFilter, jobMap]);

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <section aria-label="Key Recruitment Metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-600">Total Candidates</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <Users className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {metrics.totalCandidates}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {metrics.newCandidates} awaiting review · {metrics.onHoldCandidates} on hold
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-600">Active Job Openings</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
              <Briefcase className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {metrics.activeJobs}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {jobs.length} total requisitions across departments
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-600">Screened Candidates</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <FileCheck2 className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {metrics.screenedCandidates}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {metrics.inScreenedStage} currently in Screened stage
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-600">Shortlisted Candidates</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <UserCheck className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {metrics.shortlistedCandidates}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {metrics.shortlistRate}% shortlist rate across pipeline
          </p>
        </div>
      </section>

      {/* Visual Analytics Row */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Pipeline Stage Breakdown */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Pipeline Stage Distribution</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Real-time breakdown across all {metrics.totalCandidates} candidate records
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("reports")}
              className="text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap shrink-0"
            >
              Open Reports
            </button>
          </div>

          <div className="mt-5 flex h-3 w-full overflow-hidden rounded-md bg-slate-100">
            {statusDistribution.map((seg) =>
              seg.count > 0 ? (
                <div
                  key={seg.label}
                  className={`${seg.color} transition-all duration-200`}
                  style={{ width: `${(seg.count / Math.max(1, metrics.totalCandidates)) * 100}%` }}
                  title={`${seg.label}: ${seg.count} (${seg.pct}%)`}
                />
              ) : null
            )}
          </div>

          <div className="mt-5 space-y-3">
            {statusDistribution.map((seg) => (
              <div key={seg.label} className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2.5">
                  <span className={`h-2.5 w-2.5 rounded-sm ${seg.color}`} />
                  <span className="font-medium text-slate-700">{seg.label}</span>
                </div>
                <div className="flex items-center gap-3 font-mono text-xs tabular-nums">
                  <span className="text-slate-900 font-semibold">{seg.count}</span>
                  <span className="w-10 text-right text-slate-500">{seg.pct}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Job-wise Funnel Overview */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Job-Wise Shortlisting Summary</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Applicants and shortlist conversion per active requisition
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("jobs")}
              className="text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap shrink-0"
            >
              Manage Jobs
            </button>
          </div>

          <div className="mt-4 space-y-4">
            {jobReportRows.map((row) => {
              const maxApps = Math.max(1, ...jobReportRows.map((r) => r.totalApplications));
              const totalWidth = (row.totalApplications / maxApps) * 100;
              const shortlistedShare =
                row.totalApplications > 0
                  ? (row.shortlistedCount / row.totalApplications) * totalWidth
                  : 0;

              return (
                <div key={row.job.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <div className="min-w-0 truncate font-medium text-slate-800">
                      {row.job.title}{" "}
                      <span className="text-xs font-normal text-slate-500">· {row.job.department}</span>
                    </div>
                    <div className="shrink-0 font-mono text-xs text-slate-600 tabular-nums">
                      {row.shortlistedCount} shortlisted / {row.totalApplications} total ({row.shortlistRate}%)
                    </div>
                  </div>
                  <div className="relative h-2.5 w-full overflow-hidden rounded-md bg-slate-100">
                    <div
                      className="absolute inset-y-0 left-0 rounded-md bg-blue-200 transition-all duration-200"
                      style={{ width: `${totalWidth}%` }}
                    />
                    <div
                      className="absolute inset-y-0 left-0 rounded-md bg-emerald-600 transition-all duration-200"
                      style={{ width: `${shortlistedShare}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Smart Shortlisting Workspace */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-6 py-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Smart Shortlisting Decision Queue</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Review indicative match scores and update candidate decisions. All updates recalculate reports immediately.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-slate-400" />
                <select
                  aria-label="Filter queue by job opening"
                  value={jobFilter}
                  onChange={(e) => setJobFilter(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
                >
                  <option value="all">All Job Openings</option>
                  {jobs.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Segmented Status Tabs */}
          <div className="mt-4 flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === tab
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                <th className="px-6 py-3">Candidate</th>
                <th className="px-4 py-3">Target Job</th>
                <th className="px-4 py-3 text-right">Match Indicator</th>
                <th className="px-4 py-3 text-right">Experience</th>
                <th className="px-4 py-3">Current Status</th>
                <th className="px-6 py-3 text-right">Recruiter Decision</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {queueRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-sm text-slate-500">
                    No candidates match the selected filter criteria.
                  </td>
                </tr>
              ) : (
                queueRows.map(({ candidate, job, match }) => {
                  const score = match?.totalScore ?? 0;
                  const scoreColor =
                    score >= 75
                      ? "text-emerald-700"
                      : score >= 50
                      ? "text-blue-700"
                      : "text-amber-700";

                  return (
                    <tr key={candidate.id} className="hover:bg-blue-50/40 transition-colors">
                      <td className="px-6 py-3.5">
                        <div className="font-medium text-slate-900">{candidate.name}</div>
                        <div className="text-xs text-slate-500">
                          {candidate.id} · {candidate.education || "Education unverified"}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-slate-700">
                        <div className="font-medium text-slate-800">{job?.title ?? "Unassigned"}</div>
                        <div className="text-xs text-slate-500">{job?.department ?? "—"}</div>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        {job ? (
                          <button
                            type="button"
                            onClick={() => onInspectMatch(candidate.id, job.id)}
                            className={`inline-flex items-center gap-1.5 font-mono text-sm font-semibold tabular-nums hover:underline ${scoreColor}`}
                            title="View transparent score explanation"
                          >
                            <span>{score}/100</span>
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">N/A</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-700 tabular-nums">
                        {candidate.experienceYears} yrs
                      </td>
                      <td className="px-4 py-3.5">
                        <ApplicationStatusBadge status={candidate.status} />
                      </td>
                      <td className="px-6 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => onUpdateStatus(candidate.id, "Shortlisted")}
                            disabled={candidate.status === "Shortlisted"}
                            className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                              candidate.status === "Shortlisted"
                                ? "border-emerald-200 bg-emerald-50 text-emerald-700 cursor-default"
                                : "border-slate-200 bg-white text-slate-700 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800"
                            }`}
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>Shortlist</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onUpdateStatus(candidate.id, "On Hold")}
                            disabled={candidate.status === "On Hold"}
                            className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                              candidate.status === "On Hold"
                                ? "border-amber-200 bg-amber-50 text-amber-700 cursor-default"
                                : "border-slate-200 bg-white text-slate-700 hover:border-amber-300 hover:bg-amber-50 hover:text-amber-800"
                            }`}
                          >
                            <Clock className="h-3.5 w-3.5" />
                            <span>Hold</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onUpdateStatus(candidate.id, "Rejected")}
                            disabled={candidate.status === "Rejected"}
                            className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                              candidate.status === "Rejected"
                                ? "border-rose-200 bg-rose-50 text-rose-700 cursor-default"
                                : "border-slate-200 bg-white text-slate-700 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-800"
                            }`}
                          >
                            <X className="h-3.5 w-3.5" />
                            <span>Reject</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
