import { CheckCircle2, Clock, FileCheck, Sparkles, XCircle } from "lucide-react";
import type { ApplicationStatus, JobStatus } from "../types";

export function ApplicationStatusBadge({ status }: { status: ApplicationStatus }) {
  const styles: Record<ApplicationStatus, { box: string; label: string }> = {
    New: {
      box: "bg-sky-50 text-sky-800 border-sky-200",
      label: "New",
    },
    Screened: {
      box: "bg-blue-50 text-blue-800 border-blue-200",
      label: "Screened",
    },
    Shortlisted: {
      box: "bg-emerald-50 text-emerald-800 border-emerald-200",
      label: "Shortlisted",
    },
    "On Hold": {
      box: "bg-amber-50 text-amber-800 border-amber-200",
      label: "On Hold",
    },
    Rejected: {
      box: "bg-rose-50 text-rose-800 border-rose-200",
      label: "Rejected",
    },
  };

  const cfg = styles[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${cfg.box}`}
    >
      {status === "Shortlisted" && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />}
      {status === "Screened" && <FileCheck className="h-3.5 w-3.5 shrink-0" />}
      {status === "On Hold" && <Clock className="h-3.5 w-3.5 shrink-0" />}
      {status === "Rejected" && <XCircle className="h-3.5 w-3.5 shrink-0" />}
      {status === "New" && <Sparkles className="h-3.5 w-3.5 shrink-0" />}
      <span>{cfg.label}</span>
    </span>
  );
}

export function JobStatusBadge({ status }: { status: JobStatus }) {
  const styles: Record<JobStatus, string> = {
    Open: "bg-emerald-50 text-emerald-800 border-emerald-200",
    Paused: "bg-amber-50 text-amber-800 border-amber-200",
    Closed: "bg-slate-100 text-slate-700 border-slate-300",
  };

  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${styles[status]}`}
    >
      {status}
    </span>
  );
}
