import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  Briefcase,
  FileSearch,
  GitCompare,
  LayoutDashboard,
  Menu,
  RotateCcw,
  Users,
  X,
} from "lucide-react";
import { CandidatesView } from "./components/CandidatesView";
import { DashboardView } from "./components/DashboardView";
import { JobsView } from "./components/JobsView";
import { MatchingView } from "./components/MatchingView";
import { ReportsView } from "./components/ReportsView";
import { ScreeningView } from "./components/ScreeningView";
import type { ApplicationStatus, Candidate, JobOpening, NavSection } from "./types";
import {
  loadPersistedState,
  resetToSyntheticDemo,
  saveCandidates,
  saveJobs,
  saveSelectedJobId,
} from "./utils/storage";

interface NavItem {
  id: NavSection;
  label: string;
  subtitle: string;
  icon: typeof LayoutDashboard;
}

const NAV_ITEMS: NavItem[] = [
  {
    id: "dashboard",
    label: "Smart Dashboard",
    subtitle: "Pipeline overview & shortlisting queue",
    icon: LayoutDashboard,
  },
  {
    id: "candidates",
    label: "Candidate Management",
    subtitle: "F01 · Records, search & status tracking",
    icon: Users,
  },
  {
    id: "jobs",
    label: "Job Openings",
    subtitle: "F02 · Requisitions & matching targets",
    icon: Briefcase,
  },
  {
    id: "screening",
    label: "AI Resume Screening",
    subtitle: "F03 · Extraction & recruiter verification",
    icon: FileSearch,
  },
  {
    id: "matching",
    label: "Candidate Matching",
    subtitle: "F04 · Transparent compatibility scores",
    icon: GitCompare,
  },
  {
    id: "reports",
    label: "Business Reports",
    subtitle: "Dynamic Matching & Shortlisting reports",
    icon: BarChart3,
  },
];

export default function App() {
  const initialState = useMemo(() => loadPersistedState(), []);

  const [candidates, setCandidates] = useState<Candidate[]>(initialState.candidates);
  const [jobs, setJobs] = useState<JobOpening[]>(initialState.jobs);
  const [selectedJobId, setSelectedJobId] = useState<string>(initialState.selectedJobId);
  const [storageAvailable, setStorageAvailable] = useState<boolean>(initialState.storageAvailable);

  const [activeSection, setActiveSection] = useState<NavSection>("dashboard");
  const [focusedCandidateId, setFocusedCandidateId] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  useEffect(() => {
    const ok = saveCandidates(candidates);
    if (!ok) setStorageAvailable(false);
  }, [candidates]);

  useEffect(() => {
    const ok = saveJobs(jobs);
    if (!ok) setStorageAvailable(false);
  }, [jobs]);

  useEffect(() => {
    const ok = saveSelectedJobId(selectedJobId);
    if (!ok) setStorageAvailable(false);
  }, [selectedJobId]);

  const activeNavMeta = NAV_ITEMS.find((n) => n.id === activeSection) ?? NAV_ITEMS[0];

  const handleUpdateCandidateStatus = (candidateId: string, status: ApplicationStatus) => {
    const now = new Date().toISOString();
    setCandidates((prev) =>
      prev.map((c) => (c.id === candidateId ? { ...c, status, updatedAt: now } : c))
    );
  };

  const handleAddCandidate = (
    payload: Omit<Candidate, "id" | "createdAt" | "updatedAt">
  ): Candidate => {
    const numericIds = candidates
      .map((c) => Number(c.id.replace("CND-", "")))
      .filter((n) => !Number.isNaN(n));
    const nextNum = numericIds.length > 0 ? Math.max(...numericIds) + 1 : 1001;
    const now = new Date().toISOString();

    const newCandidate: Candidate = {
      ...payload,
      id: `CND-${nextNum}`,
      createdAt: now,
      updatedAt: now,
    };
    setCandidates((prev) => [newCandidate, ...prev]);
    return newCandidate;
  };

  const handleUpdateCandidate = (updated: Candidate) => {
    setCandidates((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
  };

  const handleAddJob = (payload: Omit<JobOpening, "id" | "createdAt">) => {
    const numericIds = jobs
      .map((j) => Number(j.id.replace("JOB-", "")))
      .filter((n) => !Number.isNaN(n));
    const nextNum = numericIds.length > 0 ? Math.max(...numericIds) + 1 : 101;
    const newJob: JobOpening = {
      ...payload,
      id: `JOB-${nextNum}`,
      createdAt: new Date().toISOString(),
    };
    setJobs((prev) => [...prev, newJob]);
    setSelectedJobId(newJob.id);
  };

  const handleUpdateJob = (updated: JobOpening) => {
    setJobs((prev) => prev.map((j) => (j.id === updated.id ? updated : j)));
  };

  const handleSelectJobForMatching = (jobId: string, navigateToMatching = false) => {
    setSelectedJobId(jobId);
    if (navigateToMatching) {
      setActiveSection("matching");
    }
  };

  const handleInspectMatch = (candidateId: string, jobId: string) => {
    setSelectedJobId(jobId);
    setFocusedCandidateId(candidateId);
    setActiveSection("matching");
  };

  const handleConfirmReset = () => {
    const reset = resetToSyntheticDemo();
    setCandidates(reset.candidates);
    setJobs(reset.jobs);
    setSelectedJobId(reset.selectedJobId);
    setFocusedCandidateId(null);
    setShowResetConfirm(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 bg-white">
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-200 px-6">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white font-display text-sm font-bold">
            TM
          </div>
          <span className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
            TalentMatch AI
          </span>
        </div>

        <nav aria-label="Primary Sidebar Navigation" className="flex-1 space-y-1 p-3 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-blue-50 text-blue-700"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${isActive ? "text-blue-600" : "text-slate-400"}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4 space-y-3">
          <div className="rounded-lg border border-blue-100 bg-blue-50/70 p-3 text-xs leading-relaxed text-slate-600">
            <div className="font-semibold text-slate-800">Synthetic Demo Workspace</div>
            <p className="mt-1">
              Academic enterprise prototype modeled on Orane&apos;s recruitment workflow. All sample records are fictional.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowResetConfirm(true)}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset Demo Data</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 flex w-72 flex-col bg-white border-r border-slate-200">
            <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
              <span className="font-display text-base font-bold text-slate-900">TalentMatch AI</span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                aria-label="Close navigation menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveSection(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium ${
                      isActive
                        ? "bg-blue-50 text-blue-700"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="border-t border-slate-200 p-4">
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  setShowResetConfirm(true);
                }}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset Demo Data</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col lg:pl-64 min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-8 border-b border-slate-200 bg-white/95 px-4 sm:px-6 backdrop-blur-xs">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate font-display text-base sm:text-lg font-semibold text-slate-900">
                {activeNavMeta.label}
              </h1>
              <p className="hidden sm:block truncate text-xs text-slate-500">
                {activeNavMeta.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setActiveSection("screening")}
              className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
            >
              Screen Resume
            </button>
          </div>
        </header>

        {/* Storage Unavailable Notice (Honest Limitation Reporting) */}
        {!storageAvailable && (
          <div
            role="alert"
            className="mx-4 mt-4 sm:mx-6 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <span className="font-semibold">Session-Only Storage Active:</span> Browser persistent
              storage (localStorage) is unavailable in this environment. Changes will work during this
              session but will reset on page refresh.
            </div>
          </div>
        )}

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {activeSection === "dashboard" && (
            <DashboardView
              candidates={candidates}
              jobs={jobs}
              onUpdateStatus={handleUpdateCandidateStatus}
              onNavigate={setActiveSection}
              onInspectMatch={handleInspectMatch}
            />
          )}

          {activeSection === "candidates" && (
            <CandidatesView
              candidates={candidates}
              jobs={jobs}
              onAddCandidate={handleAddCandidate}
              onUpdateCandidate={handleUpdateCandidate}
              onUpdateStatus={handleUpdateCandidateStatus}
            />
          )}

          {activeSection === "jobs" && (
            <JobsView
              jobs={jobs}
              candidates={candidates}
              selectedJobId={selectedJobId}
              onSelectJobForMatching={handleSelectJobForMatching}
              onAddJob={handleAddJob}
              onUpdateJob={handleUpdateJob}
            />
          )}

          {activeSection === "screening" && (
            <ScreeningView
              jobs={jobs}
              selectedJobId={selectedJobId}
              onSaveScreenedCandidate={handleAddCandidate}
              onInspectMatch={handleInspectMatch}
            />
          )}

          {activeSection === "matching" && (
            <MatchingView
              candidates={candidates}
              jobs={jobs}
              selectedJobId={selectedJobId}
              focusedCandidateId={focusedCandidateId}
              onSelectJobId={setSelectedJobId}
              onFocusCandidate={setFocusedCandidateId}
              onUpdateStatus={handleUpdateCandidateStatus}
            />
          )}

          {activeSection === "reports" && (
            <ReportsView candidates={candidates} jobs={jobs} />
          )}
        </main>
      </div>

      {/* Reset Demo Confirmation Modal */}
      {showResetConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-dialog-title"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <h3 id="reset-dialog-title" className="text-base font-semibold text-slate-900">
              Reset to Synthetic Demonstration Data?
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              This will restore the original 22 fictional candidate records and 4 fictional job openings,
              removing any custom candidates, jobs, or status updates saved in this browser.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmReset}
                className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
              >
                Restore Demo Data
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
