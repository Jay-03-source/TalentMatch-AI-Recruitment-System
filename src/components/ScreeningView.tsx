import { useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Loader2,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { SAMPLE_RESUMES } from "../data/syntheticData";
import type {
  ApplicationStatus,
  Candidate,
  ExtractedResumeDraft,
  JobOpening,
} from "../types";

interface ScreeningViewProps {
  jobs: JobOpening[];
  selectedJobId: string;
  onSaveScreenedCandidate: (
    candidate: Omit<Candidate, "id" | "createdAt" | "updatedAt">
  ) => Candidate;
  onInspectMatch: (candidateId: string, jobId: string) => void;
}

interface ReviewFormState {
  name: string;
  email: string;
  phone: string;
  education: string;
  experienceYears: string;
  experienceSummary: string;
  skills: string[];
  newSkillInput: string;
  appliedJobId: string;
  status: ApplicationStatus;
  recruiterVerified: boolean;
  verificationNotes: string;
}

type ReviewErrors = Partial<Record<"name" | "email" | "phone" | "education" | "experienceYears" | "skills" | "appliedJobId", string>>;

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.includes(",") ? result.split(",")[1] : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error("Could not read uploaded file."));
    reader.readAsDataURL(file);
  });
}

export function ScreeningView({
  jobs,
  selectedJobId,
  onSaveScreenedCandidate,
  onInspectMatch,
}: ScreeningViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [resumeText, setResumeText] = useState("");
  const [uploadedFile, setUploadedFile] = useState<{
    fileName: string;
    mimeType: string;
    base64Data: string;
  } | null>(null);

  const [isExtracting, setIsExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [aiDraftMeta, setAiDraftMeta] = useState<ExtractedResumeDraft | null>(null);
  const [hasExtracted, setHasExtracted] = useState(false);

  const [reviewForm, setReviewForm] = useState<ReviewFormState>({
    name: "",
    email: "",
    phone: "",
    education: "",
    experienceYears: "",
    experienceSummary: "",
    skills: [],
    newSkillInput: "",
    appliedJobId: selectedJobId || jobs[0]?.id || "",
    status: "Screened",
    recruiterVerified: false,
    verificationNotes: "",
  });
  const [reviewErrors, setReviewErrors] = useState<ReviewErrors>({});
  const [savedRecord, setSavedRecord] = useState<Candidate | null>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setExtractError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 6 * 1024 * 1024) {
      setExtractError("File exceeds 6 MB size limit. Please upload a smaller resume document.");
      return;
    }

    const ext = file.name.toLowerCase().split(".").pop() ?? "";
    const mimeByExt: Record<string, string> = {
      txt: "text/plain",
      md: "text/markdown",
      pdf: "application/pdf",
      png: "image/png",
      jpg: "image/jpeg",
      jpeg: "image/jpeg",
      webp: "image/webp",
    };

    const resolvedMime = file.type || mimeByExt[ext] || "";
    const supported = new Set(Object.values(mimeByExt));
    if (!supported.has(resolvedMime)) {
      setExtractError(
        `Unsupported file format (${file.name}). Upload a .txt, .md, .pdf, .png, or .jpg file, or paste resume text directly.`
      );
      return;
    }

    try {
      if (resolvedMime === "text/plain" || resolvedMime === "text/markdown") {
        const text = await file.text();
        setResumeText(text);
        setUploadedFile(null);
      } else {
        const base64Data = await fileToBase64(file);
        setUploadedFile({
          fileName: file.name,
          mimeType: resolvedMime,
          base64Data,
        });
      }
    } catch {
      setExtractError("Failed to read the selected file. Please try another file or paste text.");
    }
  };

  const handleRunExtraction = async () => {
    setExtractError(null);
    setSavedRecord(null);

    if (!resumeText.trim() && !uploadedFile) {
      setExtractError("Paste resume text or upload a supported resume file first.");
      return;
    }

    setIsExtracting(true);
    try {
      const response = await fetch("/api/screen-resume", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resumeText: resumeText.trim() || undefined,
          fileData: uploadedFile
            ? {
                mimeType: uploadedFile.mimeType,
                data: uploadedFile.base64Data,
                fileName: uploadedFile.fileName,
              }
            : undefined,
        }),
      });

      const payload = (await response.json()) as {
        extracted?: ExtractedResumeDraft;
        error?: string;
      };

      if (!response.ok || !payload.extracted) {
        throw new Error(
          payload.error || `AI extraction request failed with status ${response.status}.`
        );
      }

      const ext = payload.extracted;
      setAiDraftMeta(ext);
      setHasExtracted(true);
      setReviewErrors({});
      setReviewForm({
        name: ext.name || "",
        email: ext.email || "",
        phone: ext.phone || "",
        education: ext.education || "",
        experienceYears: ext.experienceYears !== null ? String(ext.experienceYears) : "",
        experienceSummary: ext.experienceSummary || "",
        skills: ext.skills || [],
        newSkillInput: "",
        appliedJobId: selectedJobId || jobs[0]?.id || "",
        status: "Screened",
        recruiterVerified: false,
        verificationNotes: ext.extractionNotes || "",
      });
    } catch (err) {
      setExtractError(
        err instanceof Error
          ? err.message
          : "Unable to complete AI resume screening. Check network or API configuration."
      );
    } finally {
      setIsExtracting(false);
    }
  };

  const handleAddSkillChip = () => {
    const trimmed = reviewForm.newSkillInput.trim();
    if (!trimmed) return;
    if (!reviewForm.skills.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
      setReviewForm((prev) => ({
        ...prev,
        skills: [...prev.skills, trimmed],
        newSkillInput: "",
      }));
    } else {
      setReviewForm((prev) => ({ ...prev, newSkillInput: "" }));
    }
  };

  const handleRemoveSkill = (skill: string) => {
    setReviewForm((prev) => ({
      ...prev,
      skills: prev.skills.filter((s) => s !== skill),
    }));
  };

  const validateReview = (): ReviewErrors => {
    const errors: ReviewErrors = {};
    if (!reviewForm.name.trim() || reviewForm.name.trim().length < 2) {
      errors.name = "Candidate name is required before saving.";
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!reviewForm.email.trim() || !emailRegex.test(reviewForm.email.trim())) {
      errors.email = "Valid email is required (enter manually if absent from resume).";
    }
    const digitsOnly = reviewForm.phone.replace(/\D/g, "");
    if (!reviewForm.phone.trim() || digitsOnly.length < 7) {
      errors.phone = "Valid phone number is required (enter manually if absent from resume).";
    }
    if (!reviewForm.education.trim()) {
      errors.education = "Education details are required.";
    }
    const exp = Number(reviewForm.experienceYears);
    if (reviewForm.experienceYears.trim() === "" || Number.isNaN(exp) || exp < 0 || exp > 50) {
      errors.experienceYears = "Enter numeric years of experience (0–50).";
    }
    if (reviewForm.skills.length === 0) {
      errors.skills = "Include at least one verified skill.";
    }
    if (!reviewForm.appliedJobId) {
      errors.appliedJobId = "Select a target job opening.";
    }
    return errors;
  };

  const handleSaveCandidate = (e: React.FormEvent) => {
    e.preventDefault();
    const errors = validateReview();
    if (Object.keys(errors).length > 0) {
      setReviewErrors(errors);
      return;
    }

    const created = onSaveScreenedCandidate({
      name: reviewForm.name.trim(),
      email: reviewForm.email.trim(),
      phone: reviewForm.phone.trim(),
      education: reviewForm.education.trim(),
      experienceYears: Number(reviewForm.experienceYears),
      experienceSummary: reviewForm.experienceSummary.trim(),
      skills: reviewForm.skills,
      appliedJobId: reviewForm.appliedJobId,
      status: reviewForm.status,
      source: "AI Resume Screening",
      aiExtracted: true,
      recruiterVerified: reviewForm.recruiterVerified,
      verificationNotes: reviewForm.verificationNotes.trim() || undefined,
      resumeText: resumeText.trim() || uploadedFile?.fileName || undefined,
    });

    setSavedRecord(created);
  };

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* Left: Resume Input & File Upload */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 xl:col-span-5 space-y-5">
        <div>
          <h2 className="text-base font-semibold text-slate-900">1. Resume Input & Upload</h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            Paste candidate resume text or upload a file (.txt, .md, .pdf, .png, .jpg). AI extracts only
            facts explicitly present in the document and leaves missing fields blank.
          </p>
        </div>

        {/* Sample Resumes */}
        <div className="space-y-2">
          <div className="text-xs font-semibold text-slate-700">Load Synthetic Sample Resume</div>
          <div className="flex flex-wrap gap-2">
            {SAMPLE_RESUMES.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setResumeText(preset.text);
                  setUploadedFile(null);
                  setExtractError(null);
                  setSavedRecord(null);
                }}
                title={preset.description}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 transition-colors"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Upload Zone */}
        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.md,.pdf,.png,.jpg,.jpeg,.webp"
            onChange={handleFileUpload}
            className="hidden"
          />
          <div className="flex items-center justify-between gap-3 rounded-lg border border-dashed border-slate-300 bg-slate-50/70 px-4 py-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Upload className="h-4 w-4 shrink-0 text-blue-600" />
              <div className="min-w-0 truncate text-xs text-slate-600">
                {uploadedFile ? (
                  <span className="font-medium text-slate-900">{uploadedFile.fileName}</span>
                ) : (
                  <span>Upload .pdf, .txt, .md, or image resume (max 6 MB)</span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {uploadedFile && (
                <button
                  type="button"
                  onClick={() => setUploadedFile(null)}
                  className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                  aria-label="Remove uploaded file"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap"
              >
                Choose File
              </button>
            </div>
          </div>
        </div>

        {/* Text Area */}
        <div>
          <div className="flex items-center justify-between">
            <label htmlFor="resume-text-input" className="text-xs font-semibold text-slate-700">
              Resume Text
            </label>
            {resumeText && (
              <button
                type="button"
                onClick={() => setResumeText("")}
                className="text-xs font-medium text-slate-500 hover:text-slate-800"
              >
                Clear text
              </button>
            )}
          </div>
          <textarea
            id="resume-text-input"
            rows={12}
            value={resumeText}
            onChange={(e) => setResumeText(e.target.value)}
            placeholder="Paste raw resume text here (name, contact details, education, work history, and skills)..."
            className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50/50 p-3 font-mono text-xs leading-relaxed text-slate-800 placeholder:font-sans placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
          />
        </div>

        {extractError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <div>
              <div className="font-semibold">AI Extraction Error</div>
              <p className="mt-0.5 leading-relaxed">{extractError}</p>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={handleRunExtraction}
          disabled={isExtracting}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-blue-400 transition-colors"
        >
          {isExtracting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Extracting Resume Information...</span>
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              <span>Extract Resume Details with AI</span>
            </>
          )}
        </button>
      </section>

      {/* Right: Editable Verification & Review Section */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 xl:col-span-7 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              2. Extracted Information Review & Recruiter Verification
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Verify, correct, or complete AI-extracted fields before saving to the shared candidate database.
            </p>
          </div>

          {hasExtracted && (
            <span
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold ${
                reviewForm.recruiterVerified
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-amber-200 bg-amber-50 text-amber-800"
              }`}
            >
              {reviewForm.recruiterVerified ? (
                <>
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Recruiter-Verified</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>AI-Extracted (Unverified Draft)</span>
                </>
              )}
            </span>
          )}
        </div>

        {/* Missing Fields Transparency Banner */}
        {aiDraftMeta && (aiDraftMeta.missingFields.length > 0 || aiDraftMeta.extractionNotes) && (
          <div className="rounded-lg border border-blue-200 bg-blue-50/70 p-3.5 text-xs text-slate-800 space-y-1.5">
            <div className="flex items-center gap-1.5 font-semibold text-blue-900">
              <FileText className="h-4 w-4 text-blue-600" />
              <span>AI Extraction Provenance Report</span>
            </div>
            {aiDraftMeta.missingFields.length > 0 && (
              <p>
                <span className="font-semibold">Not found in resume (left blank, not fabricated): </span>
                <span className="font-mono text-amber-900">
                  {aiDraftMeta.missingFields.join(", ")}
                </span>
              </p>
            )}
            {aiDraftMeta.extractionNotes && (
              <p className="text-slate-600">{aiDraftMeta.extractionNotes}</p>
            )}
          </div>
        )}

        {savedRecord && (
          <div
            role="status"
            className="flex flex-col gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <div>
                <div className="font-semibold">
                  Saved {savedRecord.name} ({savedRecord.id}) to Candidate Records
                </div>
                <div className="mt-0.5 text-emerald-800">
                  Status: {savedRecord.status} ·{" "}
                  {savedRecord.recruiterVerified
                    ? "Verified by recruiter"
                    : "Marked as AI-extracted pending verification"}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onInspectMatch(savedRecord.id, savedRecord.appliedJobId)}
              className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap shrink-0"
            >
              View Match Score
            </button>
          </div>
        )}

        <form onSubmit={handleSaveCandidate} noValidate className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Candidate Name <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                value={reviewForm.name}
                onChange={(e) => setReviewForm({ ...reviewForm, name: e.target.value })}
                placeholder={hasExtracted ? "Not found in resume — enter manually" : "Awaiting extraction or manual input"}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
              {reviewErrors.name && <p className="mt-1 text-xs text-rose-600">{reviewErrors.name}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Email Address <span className="text-rose-600">*</span>
              </label>
              <input
                type="email"
                value={reviewForm.email}
                onChange={(e) => setReviewForm({ ...reviewForm, email: e.target.value })}
                placeholder={hasExtracted ? "Not found in resume — enter manually" : "candidate@example.test"}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
              {reviewErrors.email && <p className="mt-1 text-xs text-rose-600">{reviewErrors.email}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Phone Number <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                value={reviewForm.phone}
                onChange={(e) => setReviewForm({ ...reviewForm, phone: e.target.value })}
                placeholder={hasExtracted ? "Not found in resume — enter manually" : "+91-90000-00000"}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
              {reviewErrors.phone && <p className="mt-1 text-xs text-rose-600">{reviewErrors.phone}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Experience (Years) <span className="text-rose-600">*</span>
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                max="50"
                value={reviewForm.experienceYears}
                onChange={(e) => setReviewForm({ ...reviewForm, experienceYears: e.target.value })}
                placeholder={hasExtracted ? "Not stated — enter years" : "e.g., 2.5"}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums focus:border-blue-500 focus:outline-none"
              />
              {reviewErrors.experienceYears && (
                <p className="mt-1 text-xs text-rose-600">{reviewErrors.experienceYears}</p>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Education <span className="text-rose-600">*</span>
            </label>
            <input
              type="text"
              value={reviewForm.education}
              onChange={(e) => setReviewForm({ ...reviewForm, education: e.target.value })}
              placeholder="Extracted degree and university"
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
            {reviewErrors.education && (
              <p className="mt-1 text-xs text-rose-600">{reviewErrors.education}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Experience Summary
            </label>
            <textarea
              rows={2}
              value={reviewForm.experienceSummary}
              onChange={(e) =>
                setReviewForm({ ...reviewForm, experienceSummary: e.target.value })
              }
              placeholder="Factual work experience summary extracted from the resume..."
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Extracted Skills <span className="text-rose-600">*</span>
            </label>
            <div className="mt-1.5 flex flex-wrap gap-1.5 rounded-lg border border-slate-200 bg-slate-50/50 p-2.5 min-h-[44px]">
              {reviewForm.skills.length === 0 ? (
                <span className="text-xs text-slate-400">No skills extracted yet. Add skills below.</span>
              ) : (
                reviewForm.skills.map((skill) => (
                  <span
                    key={skill}
                    className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-white px-2 py-0.5 text-xs font-medium text-slate-800"
                  >
                    <span>{skill}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveSkill(skill)}
                      className="text-slate-400 hover:text-rose-600"
                      aria-label={`Remove ${skill}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))
              )}
            </div>
            <div className="mt-2 flex gap-2">
              <input
                type="text"
                value={reviewForm.newSkillInput}
                onChange={(e) => setReviewForm({ ...reviewForm, newSkillInput: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddSkillChip();
                  }
                }}
                placeholder="Add a missing skill and press Enter..."
                className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddSkillChip}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Add Skill
              </button>
            </div>
            {reviewErrors.skills && (
              <p className="mt-1 text-xs text-rose-600">{reviewErrors.skills}</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Assign to Job Opening <span className="text-rose-600">*</span>
              </label>
              <select
                value={reviewForm.appliedJobId}
                onChange={(e) => setReviewForm({ ...reviewForm, appliedJobId: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              >
                {jobs.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.title} ({j.id})
                  </option>
                ))}
              </select>
              {reviewErrors.appliedJobId && (
                <p className="mt-1 text-xs text-rose-600">{reviewErrors.appliedJobId}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Initial Application Status
              </label>
              <select
                value={reviewForm.status}
                onChange={(e) =>
                  setReviewForm({ ...reviewForm, status: e.target.value as ApplicationStatus })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              >
                <option value="Screened">Screened</option>
                <option value="New">New</option>
                <option value="Shortlisted">Shortlisted</option>
                <option value="On Hold">On Hold</option>
                <option value="Rejected">Rejected</option>
              </select>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={reviewForm.recruiterVerified}
                onChange={(e) =>
                  setReviewForm({ ...reviewForm, recruiterVerified: e.target.checked })
                }
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <span className="text-xs leading-relaxed text-slate-700">
                <span className="font-semibold text-slate-900">
                  Recruiter Verification Confirmation:
                </span>{" "}
                I have reviewed the AI-extracted fields against the source resume and verified their accuracy.
              </span>
            </label>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 transition-colors"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>Save Candidate to Pipeline</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
