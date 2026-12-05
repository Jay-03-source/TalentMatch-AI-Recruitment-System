import { useMemo, useState } from "react";
import { Edit3, Plus, Search, ShieldCheck, Sparkles, X } from "lucide-react";
import type { ApplicationStatus, Candidate, JobOpening } from "../types";
import { ApplicationStatusBadge } from "./StatusBadge";

interface CandidatesViewProps {
  candidates: Candidate[];
  jobs: JobOpening[];
  onAddCandidate: (candidate: Omit<Candidate, "id" | "createdAt" | "updatedAt">) => void;
  onUpdateCandidate: (candidate: Candidate) => void;
  onUpdateStatus: (candidateId: string, status: ApplicationStatus) => void;
}

interface CandidateFormState {
  name: string;
  email: string;
  phone: string;
  education: string;
  experienceYears: string;
  experienceSummary: string;
  skillsText: string;
  appliedJobId: string;
  status: ApplicationStatus;
}

type FormErrors = Partial<Record<keyof CandidateFormState, string>>;

const ALL_STATUSES: ApplicationStatus[] = ["New", "Screened", "Shortlisted", "On Hold", "Rejected"];

function validateCandidateForm(form: CandidateFormState): FormErrors {
  const errors: FormErrors = {};
  if (!form.name.trim() || form.name.trim().length < 2) {
    errors.name = "Candidate full name is required (at least 2 characters).";
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!form.email.trim() || !emailRegex.test(form.email.trim())) {
    errors.email = "Enter a valid email address (e.g., name@example.test).";
  }
  const digitsOnly = form.phone.replace(/\D/g, "");
  if (!form.phone.trim() || digitsOnly.length < 7) {
    errors.phone = "Enter a valid contact phone number (minimum 7 digits).";
  }
  if (!form.education.trim()) {
    errors.education = "Education qualification is required.";
  }
  const exp = Number(form.experienceYears);
  if (form.experienceYears.trim() === "" || Number.isNaN(exp) || exp < 0 || exp > 50) {
    errors.experienceYears = "Experience must be a valid number between 0 and 50 years.";
  }
  const parsedSkills = form.skillsText
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (parsedSkills.length === 0) {
    errors.skillsText = "Add at least one skill separated by commas.";
  }
  if (!form.appliedJobId) {
    errors.appliedJobId = "Select a target job opening.";
  }
  return errors;
}

export function CandidatesView({
  candidates,
  jobs,
  onAddCandidate,
  onUpdateCandidate,
  onUpdateStatus,
}: CandidatesViewProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"All" | ApplicationStatus>("All");
  const [jobFilter, setJobFilter] = useState<string>("all");
  const [expFilter, setExpFilter] = useState<string>("all");

  const [modalMode, setModalMode] = useState<"add" | "edit" | null>(null);
  const [editingCandidate, setEditingCandidate] = useState<Candidate | null>(null);
  const [form, setForm] = useState<CandidateFormState>({
    name: "",
    email: "",
    phone: "",
    education: "",
    experienceYears: "0",
    experienceSummary: "",
    skillsText: "",
    appliedJobId: jobs[0]?.id ?? "",
    status: "New",
  });
  const [formErrors, setFormErrors] = useState<FormErrors>({});

  const jobMap = useMemo(() => {
    const map = new Map<string, JobOpening>();
    for (const j of jobs) map.set(j.id, j);
    return map;
  }, [jobs]);

  const filteredCandidates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return candidates.filter((c) => {
      if (statusFilter !== "All" && c.status !== statusFilter) return false;
      if (jobFilter !== "all" && c.appliedJobId !== jobFilter) return false;
      if (expFilter === "0-2" && c.experienceYears >= 2) return false;
      if (expFilter === "2-4" && (c.experienceYears < 2 || c.experienceYears >= 4)) return false;
      if (expFilter === "4+" && c.experienceYears < 4) return false;

      if (!q) return true;
      const jobTitle = jobMap.get(c.appliedJobId)?.title.toLowerCase() ?? "";
      return (
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.education.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q) ||
        jobTitle.includes(q) ||
        c.skills.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [candidates, searchQuery, statusFilter, jobFilter, expFilter, jobMap]);

  const openAddModal = () => {
    setModalMode("add");
    setEditingCandidate(null);
    setForm({
      name: "",
      email: "",
      phone: "",
      education: "",
      experienceYears: "1",
      experienceSummary: "",
      skillsText: "",
      appliedJobId: jobs[0]?.id ?? "",
      status: "New",
    });
    setFormErrors({});
  };

  const openEditModal = (candidate: Candidate) => {
    setModalMode("edit");
    setEditingCandidate(candidate);
    setForm({
      name: candidate.name,
      email: candidate.email,
      phone: candidate.phone,
      education: candidate.education,
      experienceYears: String(candidate.experienceYears),
      experienceSummary: candidate.experienceSummary,
      skillsText: candidate.skills.join(", "),
      appliedJobId: candidate.appliedJobId,
      status: candidate.status,
    });
    setFormErrors({});
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errors = validateCandidateForm(form);
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    const parsedSkills = Array.from(
      new Set(
        form.skillsText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      )
    );

    if (modalMode === "add") {
      onAddCandidate({
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        education: form.education.trim(),
        experienceYears: Number(form.experienceYears),
        experienceSummary: form.experienceSummary.trim(),
        skills: parsedSkills,
        appliedJobId: form.appliedJobId,
        status: form.status,
        source: "Manual Entry",
        aiExtracted: false,
        recruiterVerified: true,
      });
    } else if (modalMode === "edit" && editingCandidate) {
      onUpdateCandidate({
        ...editingCandidate,
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        education: form.education.trim(),
        experienceYears: Number(form.experienceYears),
        experienceSummary: form.experienceSummary.trim(),
        skills: parsedSkills,
        appliedJobId: form.appliedJobId,
        status: form.status,
        recruiterVerified: true,
        updatedAt: new Date().toISOString(),
      });
    }

    setModalMode(null);
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, email, skill, or education..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as "All" | ApplicationStatus)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="All">All Statuses</option>
              {ALL_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by job opening"
              value={jobFilter}
              onChange={(e) => setJobFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="all">All Job Openings</option>
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.title}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by experience"
              value={expFilter}
              onChange={(e) => setExpFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="all">Any Experience</option>
              <option value="0-2">Under 2 Years</option>
              <option value="2-4">2 – 4 Years</option>
              <option value="4+">4+ Years</option>
            </select>

            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>Add Candidate</span>
            </button>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
          <span className="tabular-nums">
            Showing {filteredCandidates.length} of {candidates.length} candidate records
          </span>
          {(searchQuery || statusFilter !== "All" || jobFilter !== "all" || expFilter !== "all") && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setStatusFilter("All");
                setJobFilter("all");
                setExpFilter("all");
              }}
              className="font-medium text-blue-600 hover:text-blue-700"
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Candidate Records Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                <th className="px-5 py-3">Candidate & Contact</th>
                <th className="px-4 py-3">Target Job</th>
                <th className="px-4 py-3">Education & Experience</th>
                <th className="px-4 py-3">Skills</th>
                <th className="px-4 py-3">Application Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredCandidates.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-sm text-slate-500">
                    No candidate records found. Adjust your search or add a new candidate.
                  </td>
                </tr>
              ) : (
                filteredCandidates.map((c) => {
                  const job = jobMap.get(c.appliedJobId);
                  return (
                    <tr key={c.id} className="hover:bg-blue-50/35 transition-colors align-top">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-900">{c.name}</span>
                          {c.aiExtracted && (
                            <span
                              className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium ${
                                c.recruiterVerified
                                  ? "bg-blue-50 text-blue-700"
                                  : "bg-amber-50 text-amber-800"
                              }`}
                              title={
                                c.recruiterVerified
                                  ? "AI-extracted and verified by recruiter"
                                  : "AI-extracted draft pending recruiter verification"
                              }
                            >
                              {c.recruiterVerified ? (
                                <ShieldCheck className="h-3 w-3" />
                              ) : (
                                <Sparkles className="h-3 w-3" />
                              )}
                              {c.recruiterVerified ? "AI + Verified" : "AI Draft"}
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500">{c.email}</div>
                        <div className="font-mono text-[11px] text-slate-400">
                          {c.id} · {c.phone}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-medium text-slate-800">{job?.title ?? "Unassigned"}</div>
                        <div className="text-xs text-slate-500">{job?.department ?? "—"}</div>
                      </td>
                      <td className="px-4 py-3.5 max-w-xs">
                        <div className="font-medium text-slate-800">{c.education}</div>
                        <div className="mt-0.5 font-mono text-xs text-slate-600 tabular-nums">
                          {c.experienceYears} yrs experience
                        </div>
                      </td>
                      <td className="px-4 py-3.5 max-w-xs">
                        <div className="text-xs leading-relaxed text-slate-700">
                          {c.skills.slice(0, 5).join(" · ")}
                          {c.skills.length > 5 && (
                            <span className="text-slate-400"> +{c.skills.length - 5} more</span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="space-y-1.5">
                          <ApplicationStatusBadge status={c.status} />
                          <div>
                            <select
                              aria-label={`Change status for ${c.name}`}
                              value={c.status}
                              onChange={(e) =>
                                onUpdateStatus(c.id, e.target.value as ApplicationStatus)
                              }
                              className="mt-1 rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 focus:border-blue-500 focus:outline-none"
                            >
                              {ALL_STATUSES.map((s) => (
                                <option key={s} value={s}>
                                  Set: {s}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => openEditModal(c)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 transition-colors whitespace-nowrap"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Candidate Modal */}
      {modalMode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="candidate-modal-title"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h3 id="candidate-modal-title" className="text-base font-semibold text-slate-900">
                  {modalMode === "add"
                    ? "Add New Candidate Record"
                    : `Edit Candidate — ${editingCandidate?.name}`}
                </h3>
                <p className="text-xs text-slate-500">
                  Records saved here immediately sync with screening, matching, and reports.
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
                    Full Name <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g., Riya Verma"
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                  {formErrors.name && <p className="mt-1 text-xs text-rose-600">{formErrors.name}</p>}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Email Address <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="e.g., riya.verma@example.test"
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                  {formErrors.email && <p className="mt-1 text-xs text-rose-600">{formErrors.email}</p>}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Phone Number <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="e.g., +91-90000-12345"
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                  {formErrors.phone && <p className="mt-1 text-xs text-rose-600">{formErrors.phone}</p>}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Years of Experience <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="50"
                    value={form.experienceYears}
                    onChange={(e) => setForm({ ...form, experienceYears: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums focus:border-blue-500 focus:outline-none"
                  />
                  {formErrors.experienceYears && (
                    <p className="mt-1 text-xs text-rose-600">{formErrors.experienceYears}</p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Education Qualification <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  value={form.education}
                  onChange={(e) => setForm({ ...form, education: e.target.value })}
                  placeholder="e.g., B.Tech in Computer Science, NIT Delhi"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
                {formErrors.education && (
                  <p className="mt-1 text-xs text-rose-600">{formErrors.education}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Skills (comma-separated) <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  value={form.skillsText}
                  onChange={(e) => setForm({ ...form, skillsText: e.target.value })}
                  placeholder="e.g., React, TypeScript, Node.js, PostgreSQL, Git"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
                {formErrors.skillsText && (
                  <p className="mt-1 text-xs text-rose-600">{formErrors.skillsText}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Experience Summary
                </label>
                <textarea
                  rows={2}
                  value={form.experienceSummary}
                  onChange={(e) => setForm({ ...form, experienceSummary: e.target.value })}
                  placeholder="Brief factual overview of prior roles and domain experience..."
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Target Job Opening <span className="text-rose-600">*</span>
                  </label>
                  <select
                    value={form.appliedJobId}
                    onChange={(e) => setForm({ ...form, appliedJobId: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  >
                    {jobs.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.title} ({j.id})
                      </option>
                    ))}
                  </select>
                  {formErrors.appliedJobId && (
                    <p className="mt-1 text-xs text-rose-600">{formErrors.appliedJobId}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Application Status
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value as ApplicationStatus })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  >
                    {ALL_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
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
                  {modalMode === "add" ? "Save Candidate" : "Update Candidate"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
