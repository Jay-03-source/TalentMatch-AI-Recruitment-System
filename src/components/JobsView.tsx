import { useMemo, useState } from "react";
import { ArrowRight, CheckCircle2, Edit3, Plus, Search, X } from "lucide-react";
import type { Candidate, JobOpening, JobStatus } from "../types";
import { JobStatusBadge } from "./StatusBadge";

interface JobsViewProps {
  jobs: JobOpening[];
  candidates: Candidate[];
  selectedJobId: string;
  onSelectJobForMatching: (jobId: string, navigateToMatching?: boolean) => void;
  onAddJob: (job: Omit<JobOpening, "id" | "createdAt">) => void;
  onUpdateJob: (job: JobOpening) => void;
}

interface JobFormState {
  title: string;
  department: string;
  location: string;
  description: string;
  requiredSkillsText: string;
  qualification: string;
  minExperienceYears: string;
  status: JobStatus;
}

type JobFormErrors = Partial<Record<keyof JobFormState, string>>;

function validateJobForm(form: JobFormState): JobFormErrors {
  const errors: JobFormErrors = {};
  if (!form.title.trim() || form.title.trim().length < 3) {
    errors.title = "Job title is required (at least 3 characters).";
  }
  if (!form.department.trim()) {
    errors.department = "Department name is required.";
  }
  if (!form.location.trim()) {
    errors.location = "Work location or mode is required.";
  }
  if (!form.description.trim() || form.description.trim().length < 15) {
    errors.description = "Provide a clear job description (at least 15 characters).";
  }
  const skills = form.requiredSkillsText
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (skills.length === 0) {
    errors.requiredSkillsText = "List at least one required skill separated by commas.";
  }
  if (!form.qualification.trim()) {
    errors.qualification = "Required academic qualification is required.";
  }
  const minExp = Number(form.minExperienceYears);
  if (form.minExperienceYears.trim() === "" || Number.isNaN(minExp) || minExp < 0 || minExp > 30) {
    errors.minExperienceYears = "Minimum experience must be between 0 and 30 years.";
  }
  return errors;
}

export function JobsView({
  jobs,
  candidates,
  selectedJobId,
  onSelectJobForMatching,
  onAddJob,
  onUpdateJob,
}: JobsViewProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"All" | JobStatus>("All");

  const [modalMode, setModalMode] = useState<"add" | "edit" | null>(null);
  const [editingJob, setEditingJob] = useState<JobOpening | null>(null);
  const [form, setForm] = useState<JobFormState>({
    title: "",
    department: "",
    location: "",
    description: "",
    requiredSkillsText: "",
    qualification: "",
    minExperienceYears: "2",
    status: "Open",
  });
  const [formErrors, setFormErrors] = useState<JobFormErrors>({});

  const applicantStatsByJob = useMemo(() => {
    const map = new Map<string, { total: number; screened: number; shortlisted: number }>();
    for (const job of jobs) {
      const list = candidates.filter((c) => c.appliedJobId === job.id);
      map.set(job.id, {
        total: list.length,
        screened: list.filter((c) => c.status !== "New").length,
        shortlisted: list.filter((c) => c.status === "Shortlisted").length,
      });
    }
    return map;
  }, [jobs, candidates]);

  const filteredJobs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return jobs.filter((j) => {
      if (statusFilter !== "All" && j.status !== statusFilter) return false;
      if (!q) return true;
      return (
        j.title.toLowerCase().includes(q) ||
        j.department.toLowerCase().includes(q) ||
        j.id.toLowerCase().includes(q) ||
        j.requiredSkills.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [jobs, searchQuery, statusFilter]);

  const openAddModal = () => {
    setModalMode("add");
    setEditingJob(null);
    setForm({
      title: "",
      department: "",
      location: "Noida / Hybrid",
      description: "",
      requiredSkillsText: "",
      qualification: "",
      minExperienceYears: "2",
      status: "Open",
    });
    setFormErrors({});
  };

  const openEditModal = (job: JobOpening) => {
    setModalMode("edit");
    setEditingJob(job);
    setForm({
      title: job.title,
      department: job.department,
      location: job.location,
      description: job.description,
      requiredSkillsText: job.requiredSkills.join(", "),
      qualification: job.qualification,
      minExperienceYears: String(job.minExperienceYears),
      status: job.status,
    });
    setFormErrors({});
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errors = validateJobForm(form);
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    const requiredSkills = Array.from(
      new Set(
        form.requiredSkillsText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      )
    );

    if (modalMode === "add") {
      onAddJob({
        title: form.title.trim(),
        department: form.department.trim(),
        location: form.location.trim(),
        description: form.description.trim(),
        requiredSkills,
        qualification: form.qualification.trim(),
        minExperienceYears: Number(form.minExperienceYears),
        status: form.status,
      });
    } else if (modalMode === "edit" && editingJob) {
      onUpdateJob({
        ...editingJob,
        title: form.title.trim(),
        department: form.department.trim(),
        location: form.location.trim(),
        description: form.description.trim(),
        requiredSkills,
        qualification: form.qualification.trim(),
        minExperienceYears: Number(form.minExperienceYears),
        status: form.status,
      });
    }

    setModalMode(null);
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search job title, department, ID, or required skill..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter jobs by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as "All" | JobStatus)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="All">All Requisitions</option>
              <option value="Open">Open</option>
              <option value="Paused">Paused</option>
              <option value="Closed">Closed</option>
            </select>

            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>Add Job Opening</span>
            </button>
          </div>
        </div>
      </div>

      {/* Job Cards */}
      {filteredJobs.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
          No job openings match your current filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {filteredJobs.map((job) => {
            const isSelected = job.id === selectedJobId;
            const stats = applicantStatsByJob.get(job.id) ?? {
              total: 0,
              screened: 0,
              shortlisted: 0,
            };

            return (
              <article
                key={job.id}
                className={`flex flex-col justify-between rounded-xl border bg-white p-6 transition-colors ${
                  isSelected ? "border-blue-400 ring-1 ring-blue-100" : "border-slate-200"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-xs text-slate-500">
                        <span className="font-mono font-medium text-slate-600">{job.id}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{job.department}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{job.location}</span>
                      </div>
                      <h3 className="mt-1 text-lg font-semibold text-slate-900">{job.title}</h3>
                    </div>
                    <JobStatusBadge status={job.status} />
                  </div>

                  <p className="mt-3 text-sm leading-relaxed text-slate-600">{job.description}</p>

                  <dl className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
                    <div>
                      <dt className="text-xs font-medium text-slate-500">Minimum Experience</dt>
                      <dd className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                        {job.minExperienceYears} years
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-slate-500">Required Qualification</dt>
                      <dd className="mt-0.5 text-sm font-medium text-slate-800">{job.qualification}</dd>
                    </div>
                  </dl>

                  <div className="mt-4">
                    <div className="text-xs font-medium text-slate-500">Required Skills</div>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {job.requiredSkills.map((skill) => (
                        <span
                          key={skill}
                          className="rounded-md border border-blue-100 bg-blue-50/70 px-2 py-0.5 text-xs font-medium text-blue-800"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                  <div className="font-mono text-xs text-slate-600 tabular-nums">
                    {stats.total} applicants · {stats.screened} screened · {stats.shortlisted} shortlisted
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditModal(job)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onSelectJobForMatching(job.id, true)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                        isSelected
                          ? "bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100"
                          : "bg-blue-600 text-white hover:bg-blue-700"
                      }`}
                    >
                      {isSelected && <CheckCircle2 className="h-3.5 w-3.5" />}
                      <span>{isSelected ? "Active Matching Target" : "Select for Matching"}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Add / Edit Job Modal */}
      {modalMode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="job-modal-title"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h3 id="job-modal-title" className="text-base font-semibold text-slate-900">
                  {modalMode === "add"
                    ? "Create New Job Opening"
                    : `Edit Job Opening — ${editingJob?.id}`}
                </h3>
                <p className="text-xs text-slate-500">
                  New and updated job requirements immediately feed candidate matching and reports.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} noValidate className="space-y-4 p-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Job Title <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="e.g., Cloud Support Engineer"
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                  {formErrors.title && <p className="mt-1 text-xs text-rose-600">{formErrors.title}</p>}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Department <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={form.department}
                    onChange={(e) => setForm({ ...form, department: e.target.value })}
                    placeholder="e.g., IT Infrastructure"
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                  {formErrors.department && (
                    <p className="mt-1 text-xs text-rose-600">{formErrors.department}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Location / Work Mode <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                    placeholder="e.g., Noida / Hybrid"
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                  {formErrors.location && (
                    <p className="mt-1 text-xs text-rose-600">{formErrors.location}</p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Min Exp (Years) <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      max="30"
                      value={form.minExperienceYears}
                      onChange={(e) => setForm({ ...form, minExperienceYears: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums focus:border-blue-500 focus:outline-none"
                    />
                    {formErrors.minExperienceYears && (
                      <p className="mt-1 text-xs text-rose-600">{formErrors.minExperienceYears}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Status</label>
                    <select
                      value={form.status}
                      onChange={(e) => setForm({ ...form, status: e.target.value as JobStatus })}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                    >
                      <option value="Open">Open</option>
                      <option value="Paused">Paused</option>
                      <option value="Closed">Closed</option>
                    </select>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Required Qualification <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  value={form.qualification}
                  onChange={(e) => setForm({ ...form, qualification: e.target.value })}
                  placeholder="e.g., B.Tech / B.Sc. in Computer Science or IT"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
                {formErrors.qualification && (
                  <p className="mt-1 text-xs text-rose-600">{formErrors.qualification}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Required Skills (comma-separated) <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  value={form.requiredSkillsText}
                  onChange={(e) => setForm({ ...form, requiredSkillsText: e.target.value })}
                  placeholder="e.g., SQL, Python, Power BI, ETL, Excel"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
                {formErrors.requiredSkillsText && (
                  <p className="mt-1 text-xs text-rose-600">{formErrors.requiredSkillsText}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Job Description <span className="text-rose-600">*</span>
                </label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Outline core responsibilities, team context, and deliverables..."
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
                {formErrors.description && (
                  <p className="mt-1 text-xs text-rose-600">{formErrors.description}</p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setModalMode(null)}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  {modalMode === "add" ? "Publish Job Opening" : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
