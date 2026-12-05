import { useMemo, useState } from "react";
import { Download, FileSpreadsheet, Search } from "lucide-react";
import type { ApplicationStatus, Candidate, JobOpening, JobStatus } from "../types";
import { calculateMatchBreakdown, computeJobShortlistingReport } from "../utils/matching";
import { ApplicationStatusBadge, JobStatusBadge } from "./StatusBadge";

interface ReportsViewProps {
  candidates: Candidate[];
  jobs: JobOpening[];
}

function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const escape = (val: string | number) => {
    const str = String(val ?? "");
    if (str.includes(",") || str.includes('"') || str.includes("\n")) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent = [headers.map(escape).join(","), ...rows.map((r) => r.map(escape).join(","))].join(
    "\n"
  );
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function ReportsView({ candidates, jobs }: ReportsViewProps) {
  const [activeReport, setActiveReport] = useState<"reportA" | "reportB">("reportA");

  // Report A Filters
  const [reportAJobMode, setReportAJobMode] = useState<string>("assigned");
  const [reportAStatusFilter, setReportAStatusFilter] = useState<"All" | ApplicationStatus>("All");
  const [reportAScoreFilter, setReportAScoreFilter] = useState<"all" | "75+" | "50+" | "<50">("all");
  const [reportASearch, setReportASearch] = useState("");

  // Report B Filters
  const [reportBDeptFilter, setReportBDeptFilter] = useState<string>("all");
  const [reportBStatusFilter, setReportBStatusFilter] = useState<"All" | JobStatus>("All");

  const jobMap = useMemo(() => {
    const map = new Map<string, JobOpening>();
    for (const j of jobs) map.set(j.id, j);
    return map;
  }, [jobs]);

  // Report A Dynamic Rows
  const reportARows = useMemo(() => {
    const q = reportASearch.trim().toLowerCase();

    return candidates
      .map((candidate) => {
        const targetJob =
          reportAJobMode === "assigned"
            ? jobMap.get(candidate.appliedJobId)
            : jobMap.get(reportAJobMode);

        if (!targetJob) return null;
        const breakdown = calculateMatchBreakdown(candidate, targetJob);
        return {
          candidate,
          job: targetJob,
          breakdown,
        };
      })
      .filter((row): row is NonNullable<typeof row> => row !== null)
      .filter((row) =>
        reportAStatusFilter === "All" ? true : row.candidate.status === reportAStatusFilter
      )
      .filter((row) => {
        if (reportAScoreFilter === "75+") return row.breakdown.totalScore >= 75;
        if (reportAScoreFilter === "50+") return row.breakdown.totalScore >= 50;
        if (reportAScoreFilter === "<50") return row.breakdown.totalScore < 50;
        return true;
      })
      .filter((row) => {
        if (!q) return true;
        return (
          row.candidate.name.toLowerCase().includes(q) ||
          row.job.title.toLowerCase().includes(q) ||
          row.breakdown.matchedSkills.some((s) => s.toLowerCase().includes(q)) ||
          row.breakdown.missingSkills.some((s) => s.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => b.breakdown.totalScore - a.breakdown.totalScore);
  }, [candidates, jobMap, reportAJobMode, reportAStatusFilter, reportAScoreFilter, reportASearch]);

  // Report A Visual Chart Data
  const scoreBands = useMemo(() => {
    const bands = [
      { label: "80 – 100 (Strong)", min: 80, max: 100, count: 0, color: "#16a34a" },
      { label: "60 – 79 (Good)", min: 60, max: 79, count: 0, color: "#2563eb" },
      { label: "40 – 59 (Partial)", min: 40, max: 59, count: 0, color: "#d97706" },
      { label: "0 – 39 (Low)", min: 0, max: 39, count: 0, color: "#dc2626" },
    ];
    for (const row of reportARows) {
      const s = row.breakdown.totalScore;
      const band = bands.find((b) => s >= b.min && s <= b.max);
      if (band) band.count += 1;
    }
    return bands;
  }, [reportARows]);

  const missingSkillFrequency = useMemo(() => {
    const counts = new Map<string, number>();
    for (const row of reportARows) {
      for (const skill of row.breakdown.missingSkills) {
        counts.set(skill, (counts.get(skill) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .map(([skill, count]) => ({ skill, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [reportARows]);

  // Report B Dynamic Rows
  const departments = useMemo(
    () => Array.from(new Set(jobs.map((j) => j.department))),
    [jobs]
  );

  const reportBRows = useMemo(() => {
    return computeJobShortlistingReport(jobs, candidates)
      .filter((row) =>
        reportBDeptFilter === "all" ? true : row.job.department === reportBDeptFilter
      )
      .filter((row) =>
        reportBStatusFilter === "All" ? true : row.job.status === reportBStatusFilter
      );
  }, [jobs, candidates, reportBDeptFilter, reportBStatusFilter]);

  const reportBTotals = useMemo(() => {
    return reportBRows.reduce(
      (acc, r) => ({
        totalApplications: acc.totalApplications + r.totalApplications,
        newCount: acc.newCount + r.newCount,
        screenedCount: acc.screenedCount + r.screenedCount,
        shortlistedCount: acc.shortlistedCount + r.shortlistedCount,
        onHoldCount: acc.onHoldCount + r.onHoldCount,
        rejectedCount: acc.rejectedCount + r.rejectedCount,
      }),
      {
        totalApplications: 0,
        newCount: 0,
        screenedCount: 0,
        shortlistedCount: 0,
        onHoldCount: 0,
        rejectedCount: 0,
      }
    );
  }, [reportBRows]);

  const handleExportReportA = () => {
    downloadCsv(
      "talentmatch_candidate_matching_report.csv",
      [
        "Candidate ID",
        "Candidate Name",
        "Job Title",
        "Matching Score",
        "Matched Skills",
        "Missing Skills",
        "Experience (Years)",
        "Application Status",
      ],
      reportARows.map((r) => [
        r.candidate.id,
        r.candidate.name,
        r.job.title,
        `${r.breakdown.totalScore}/100`,
        r.breakdown.matchedSkills.join("; "),
        r.breakdown.missingSkills.join("; ") || "None",
        r.candidate.experienceYears,
        r.candidate.status,
      ])
    );
  };

  const handleExportReportB = () => {
    downloadCsv(
      "talentmatch_job_shortlisting_report.csv",
      [
        "Job ID",
        "Job Title",
        "Department",
        "Total Applications",
        "New",
        "Screened Candidates",
        "Shortlisted Candidates",
        "On-Hold Candidates",
        "Rejected Candidates",
        "Shortlist Rate (%)",
      ],
      reportBRows.map((r) => [
        r.job.id,
        r.job.title,
        r.job.department,
        r.totalApplications,
        r.newCount,
        r.screenedCount,
        r.shortlistedCount,
        r.onHoldCount,
        r.rejectedCount,
        `${r.shortlistRate}%`,
      ])
    );
  };

  return (
    <div className="space-y-6">
      {/* Report Switcher */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit">
          <button
            type="button"
            onClick={() => setActiveReport("reportA")}
            className={`rounded-md px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              activeReport === "reportA"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Report A: Candidate Matching Report
          </button>
          <button
            type="button"
            onClick={() => setActiveReport("reportB")}
            className={`rounded-md px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              activeReport === "reportB"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Report B: Job-Wise Shortlisting Report
          </button>
        </div>

        <button
          type="button"
          onClick={activeReport === "reportA" ? handleExportReportA : handleExportReportB}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="h-4 w-4" />
          <span>Export CSV</span>
        </button>
      </div>

      {/* REPORT A: CANDIDATE MATCHING REPORT */}
      {activeReport === "reportA" && (
        <div className="space-y-6">
          {/* Filters */}
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative flex-1 max-w-sm">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={reportASearch}
                  onChange={(e) => setReportASearch(e.target.value)}
                  placeholder="Search candidate, job title, or skill..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Report A job evaluation mode"
                  value={reportAJobMode}
                  onChange={(e) => setReportAJobMode(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
                >
                  <option value="assigned">Evaluate Against Assigned Job</option>
                  {jobs.map((j) => (
                    <option key={j.id} value={j.id}>
                      Benchmark All vs: {j.title}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Report A status filter"
                  value={reportAStatusFilter}
                  onChange={(e) =>
                    setReportAStatusFilter(e.target.value as "All" | ApplicationStatus)
                  }
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
                >
                  <option value="All">All Statuses</option>
                  <option value="New">New</option>
                  <option value="Screened">Screened</option>
                  <option value="Shortlisted">Shortlisted</option>
                  <option value="On Hold">On Hold</option>
                  <option value="Rejected">Rejected</option>
                </select>

                <select
                  aria-label="Report A score threshold"
                  value={reportAScoreFilter}
                  onChange={(e) =>
                    setReportAScoreFilter(e.target.value as "all" | "75+" | "50+" | "<50")
                  }
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
                >
                  <option value="all">All Scores</option>
                  <option value="75+">Score 75+</option>
                  <option value="50+">Score 50+</option>
                  <option value="<50">Score Below 50</option>
                </select>
              </div>
            </div>
          </div>

          {/* Charts Row for Report A */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <h3 className="text-sm font-semibold text-slate-900">
                Compatibility Score Distribution
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Live breakdown across {reportARows.length} evaluated candidate records
              </p>

              <div className="mt-5 space-y-3.5">
                {scoreBands.map((band) => {
                  const maxBand = Math.max(1, ...scoreBands.map((b) => b.count));
                  const pct = Math.round((band.count / maxBand) * 100);
                  return (
                    <div key={band.label} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-700">{band.label}</span>
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          {band.count} candidates
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-md bg-slate-100">
                        <div
                          className="h-full rounded-md transition-all duration-200"
                          style={{ width: `${pct}%`, backgroundColor: band.color }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <h3 className="text-sm font-semibold text-slate-900">
                Top Missing Required Skills
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Most frequent skill gaps identified in the current report view
              </p>

              {missingSkillFrequency.length === 0 ? (
                <div className="mt-8 text-center text-xs text-slate-500">
                  No missing required skills across the currently filtered candidates.
                </div>
              ) : (
                <div className="mt-5 space-y-3">
                  {missingSkillFrequency.map((item) => {
                    const maxGap = Math.max(1, ...missingSkillFrequency.map((m) => m.count));
                    const widthPct = Math.round((item.count / maxGap) * 100);
                    return (
                      <div key={item.skill} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-700">{item.skill}</span>
                          <span className="font-mono text-rose-700 font-semibold tabular-nums">
                            {item.count} gaps
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-md bg-slate-100">
                          <div
                            className="h-full rounded-md bg-rose-500 transition-all duration-200"
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Report A Data Table */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="h-4 w-4 text-blue-600" />
                <h3 className="text-sm font-semibold text-slate-900">
                  Report A — Candidate Matching Report
                </h3>
              </div>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {reportARows.length} rows
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                    <th className="px-5 py-3">Candidate Name</th>
                    <th className="px-4 py-3">Job Title</th>
                    <th className="px-4 py-3 text-right">Matching Score</th>
                    <th className="px-4 py-3">Matched Skills</th>
                    <th className="px-4 py-3">Missing Skills</th>
                    <th className="px-4 py-3 text-right">Experience</th>
                    <th className="px-5 py-3">Application Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {reportARows.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-6 py-10 text-center text-xs text-slate-500">
                        No candidate matching records satisfy the selected filters.
                      </td>
                    </tr>
                  ) : (
                    reportARows.map(({ candidate, job, breakdown }) => (
                      <tr key={`${candidate.id}-${job.id}`} className="hover:bg-blue-50/35 align-top">
                        <td className="px-5 py-3.5">
                          <div className="font-semibold text-slate-900">{candidate.name}</div>
                          <div className="font-mono text-[11px] text-slate-400">{candidate.id}</div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-medium text-slate-800">{job.title}</div>
                          <div className="text-xs text-slate-500">{job.department}</div>
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono text-sm font-semibold tabular-nums text-blue-700">
                          {breakdown.totalScore}/100
                        </td>
                        <td className="px-4 py-3.5 max-w-[220px] text-xs text-emerald-800">
                          {breakdown.matchedSkills.length > 0
                            ? breakdown.matchedSkills.join(", ")
                            : "None"}
                        </td>
                        <td className="px-4 py-3.5 max-w-[220px] text-xs text-rose-700">
                          {breakdown.missingSkills.length > 0
                            ? breakdown.missingSkills.join(", ")
                            : "None"}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                          {candidate.experienceYears} yrs
                        </td>
                        <td className="px-5 py-3.5">
                          <ApplicationStatusBadge status={candidate.status} />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* REPORT B: JOB-WISE SHORTLISTING REPORT */}
      {activeReport === "reportB" && (
        <div className="space-y-6">
          {/* Filters */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-600">
              Aggregated dynamically from live candidate statuses across all job requisitions.
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter Report B by department"
                value={reportBDeptFilter}
                onChange={(e) => setReportBDeptFilter(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
              >
                <option value="all">All Departments</option>
                {departments.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter Report B by job status"
                value={reportBStatusFilter}
                onChange={(e) => setReportBStatusFilter(e.target.value as "All" | JobStatus)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
              >
                <option value="All">All Job Statuses</option>
                <option value="Open">Open</option>
                <option value="Paused">Paused</option>
                <option value="Closed">Closed</option>
              </select>
            </div>
          </div>

          {/* Stacked Pipeline Bar Chart */}
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Job-Wise Pipeline Funnel Breakdown
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Proportional distribution of candidate outcomes per job opening
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-sky-500" /> New
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-blue-600" /> Screened
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-emerald-600" /> Shortlisted
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-amber-500" /> On Hold
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-rose-500" /> Rejected
                </span>
              </div>
            </div>

            <div className="mt-5 space-y-4">
              {reportBRows.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-500">
                  No job openings match the selected filters.
                </div>
              ) : (
                reportBRows.map((row) => {
                  const total = Math.max(1, row.totalApplications);
                  const segments = [
                    { label: "New", count: row.newCount, color: "bg-sky-500" },
                    { label: "Screened", count: row.screenedCount, color: "bg-blue-600" },
                    { label: "Shortlisted", count: row.shortlistedCount, color: "bg-emerald-600" },
                    { label: "On Hold", count: row.onHoldCount, color: "bg-amber-500" },
                    { label: "Rejected", count: row.rejectedCount, color: "bg-rose-500" },
                  ];

                  return (
                    <div key={row.job.id} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-800">
                          {row.job.title}{" "}
                          <span className="font-normal text-slate-500">({row.job.id})</span>
                        </span>
                        <span className="font-mono text-slate-600 tabular-nums">
                          {row.totalApplications} total · {row.shortlistedCount} shortlisted ({row.shortlistRate}%)
                        </span>
                      </div>
                      <div className="flex h-4 w-full overflow-hidden rounded-md bg-slate-100">
                        {row.totalApplications > 0 &&
                          segments.map((seg) =>
                            seg.count > 0 ? (
                              <div
                                key={seg.label}
                                className={`${seg.color} transition-all duration-200`}
                                style={{ width: `${(seg.count / total) * 100}%` }}
                                title={`${seg.label}: ${seg.count}`}
                              />
                            ) : null
                          )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Report B Table */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="h-4 w-4 text-blue-600" />
                <h3 className="text-sm font-semibold text-slate-900">
                  Report B — Job-Wise Shortlisting Report
                </h3>
              </div>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {reportBRows.length} job openings
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                    <th className="px-5 py-3">Job Title</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Total Applications</th>
                    <th className="px-4 py-3 text-right">Screened Candidates</th>
                    <th className="px-4 py-3 text-right">Shortlisted Candidates</th>
                    <th className="px-4 py-3 text-right">On-Hold Candidates</th>
                    <th className="px-4 py-3 text-right">Rejected Candidates</th>
                    <th className="px-5 py-3 text-right">Shortlist Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {reportBRows.map((r) => (
                    <tr key={r.job.id} className="hover:bg-blue-50/35">
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-slate-900">{r.job.title}</div>
                        <div className="text-xs text-slate-500">
                          {r.job.id} · {r.job.department}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <JobStatusBadge status={r.job.status} />
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono font-semibold text-slate-900 tabular-nums">
                        {r.totalApplications}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-blue-700 tabular-nums">
                        {r.screenedCount}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                        {r.shortlistedCount}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-amber-700 tabular-nums">
                        {r.onHoldCount}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-rose-700 tabular-nums">
                        {r.rejectedCount}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono font-semibold text-slate-800 tabular-nums">
                        {r.shortlistRate}%
                      </td>
                    </tr>
                  ))}
                </tbody>
                {reportBRows.length > 0 && (
                  <tfoot>
                    <tr className="border-t border-slate-200 bg-slate-50 font-semibold text-slate-900">
                      <td className="px-5 py-3 text-xs uppercase tracking-wide text-slate-600" colSpan={2}>
                        Total Across Filtered Requisitions
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        {reportBTotals.totalApplications}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-blue-700 tabular-nums">
                        {reportBTotals.screenedCount}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-emerald-700 tabular-nums">
                        {reportBTotals.shortlistedCount}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-amber-700 tabular-nums">
                        {reportBTotals.onHoldCount}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-rose-700 tabular-nums">
                        {reportBTotals.rejectedCount}
                      </td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums">
                        {reportBTotals.totalApplications > 0
                          ? Math.round(
                              (reportBTotals.shortlistedCount / reportBTotals.totalApplications) *
                                100
                            )
                          : 0}
                        %
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
