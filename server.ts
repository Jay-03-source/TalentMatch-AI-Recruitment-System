import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, Type } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === "production";

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    throw new Error(
      "GEMINI_API_KEY is not configured on the server. Configure it in Settings > Secrets to use AI Resume Screening."
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

interface ScreenResumeRequestBody {
  resumeText?: string;
  fileData?: {
    mimeType: string;
    data: string;
    fileName?: string;
  };
}

interface ExtractedResumePayload {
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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "12mb" }));

  app.get("/api/health", (_req, res) => {
    const key = process.env.GEMINI_API_KEY?.trim();
    const geminiConfigured = Boolean(key && key !== "MY_GEMINI_API_KEY");
    res.json({ ok: true, geminiConfigured });
  });

  app.post("/api/screen-resume", async (req, res) => {
    try {
      const body = (req.body || {}) as ScreenResumeRequestBody;
      const resumeText = typeof body.resumeText === "string" ? body.resumeText.trim() : "";
      const fileData = body.fileData;

      if (!resumeText && (!fileData || !fileData.data || !fileData.mimeType)) {
        res.status(400).json({
          error: "Please provide resume text or upload a supported resume file before running AI screening.",
        });
        return;
      }

      const allowedMimeTypes = new Set([
        "application/pdf",
        "image/png",
        "image/jpeg",
        "image/webp",
        "text/plain",
        "text/markdown",
      ]);

      if (fileData && !allowedMimeTypes.has(fileData.mimeType)) {
        res.status(400).json({
          error: `Unsupported file type (${fileData.mimeType}). Please upload a .txt, .md, .pdf, .png, or .jpg resume.`,
        });
        return;
      }

      const ai = getGeminiClient();

      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

      if (fileData && fileData.data) {
        if (fileData.mimeType === "text/plain" || fileData.mimeType === "text/markdown") {
          const decodedText = Buffer.from(fileData.data, "base64").toString("utf-8");
          parts.push({
            text: `Uploaded resume file (${fileData.fileName || "resume.txt"}):\n\n${decodedText}`,
          });
        } else {
          parts.push({
            inlineData: {
              mimeType: fileData.mimeType,
              data: fileData.data,
            },
          });
        }
      }

      if (resumeText) {
        parts.push({
          text: `Resume text provided by recruiter:\n\n${resumeText}`,
        });
      }

      parts.push({
        text: "Extract the candidate details strictly from the provided resume content. Do not invent or assume any missing information.",
      });

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: { parts },
        config: {
          systemInstruction:
            "You are a factual enterprise resume extraction engine for TalentMatch AI. " +
            "Extract ONLY information that is explicitly stated in the provided resume text or document. " +
            "CRITICAL ANTI-HALLUCINATION RULE: Never invent, infer, guess, or fabricate missing fields. " +
            "If candidate name, email, phone, education, experience summary, or skills are missing from the resume, return an empty string (or empty array for skills). " +
            "For experienceYears: compute total professional work experience in years (e.g., 2.5) ONLY if explicitly stated or directly calculable from employment date ranges in the resume; otherwise return -1. " +
            "List every field that was absent or unclear in missingFields using exact labels: 'name', 'email', 'phone', 'education', 'experienceYears', 'experienceSummary', 'skills'.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              name: {
                type: Type.STRING,
                description: "Full name explicitly written on the resume, or empty string if absent.",
              },
              email: {
                type: Type.STRING,
                description: "Email address explicitly written on the resume, or empty string if absent.",
              },
              phone: {
                type: Type.STRING,
                description: "Phone number explicitly written on the resume, or empty string if absent.",
              },
              education: {
                type: Type.STRING,
                description: "Highest degree, specialization, and institution if stated, or empty string if absent.",
              },
              experienceYears: {
                type: Type.NUMBER,
                description: "Total years of professional experience stated or calculable from dates; -1 if not stated.",
              },
              experienceSummary: {
                type: Type.STRING,
                description: "Brief factual summary of roles/work history stated in the resume, or empty string if absent.",
              },
              skills: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "List of technical or professional skills explicitly listed in the resume.",
              },
              missingFields: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "Field names not present in the resume.",
              },
              extractionNotes: {
                type: Type.STRING,
                description: "Short factual note highlighting ambiguities or fields requiring recruiter verification.",
              },
            },
            required: [
              "name",
              "email",
              "phone",
              "education",
              "experienceYears",
              "experienceSummary",
              "skills",
              "missingFields",
              "extractionNotes",
            ],
          },
        },
      });

      const rawText = response.text?.trim();
      if (!rawText) {
        res.status(502).json({
          error: "AI screening returned an empty response. Please try again or review the resume format.",
        });
        return;
      }

      const parsed = JSON.parse(rawText) as {
        name?: string;
        email?: string;
        phone?: string;
        education?: string;
        experienceYears?: number;
        experienceSummary?: string;
        skills?: string[];
        missingFields?: string[];
        extractionNotes?: string;
      };

      const experienceYears =
        typeof parsed.experienceYears === "number" && parsed.experienceYears >= 0
          ? Math.round(parsed.experienceYears * 10) / 10
          : null;

      const skills = Array.isArray(parsed.skills)
        ? Array.from(new Set(parsed.skills.map((s) => String(s).trim()).filter(Boolean)))
        : [];

      const payload: ExtractedResumePayload = {
        name: typeof parsed.name === "string" ? parsed.name.trim() : "",
        email: typeof parsed.email === "string" ? parsed.email.trim() : "",
        phone: typeof parsed.phone === "string" ? parsed.phone.trim() : "",
        education: typeof parsed.education === "string" ? parsed.education.trim() : "",
        experienceYears,
        experienceSummary:
          typeof parsed.experienceSummary === "string" ? parsed.experienceSummary.trim() : "",
        skills,
        missingFields: Array.isArray(parsed.missingFields)
          ? parsed.missingFields.map((f) => String(f).trim()).filter(Boolean)
          : [],
        extractionNotes:
          typeof parsed.extractionNotes === "string" ? parsed.extractionNotes.trim() : "",
      };

      res.json({ extracted: payload });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Unknown AI screening error";
      console.error("[/api/screen-resume] Error:", err);

      if (message.includes("GEMINI_API_KEY")) {
        res.status(500).json({ error: message });
        return;
      }
      if (message.includes("API_KEY_INVALID") || message.includes("PERMISSION_DENIED") || message.includes("403")) {
        res.status(403).json({
          error: "Gemini API key was rejected (invalid or missing permission). Please check your API key in Settings > Secrets.",
        });
        return;
      }
      if (message.includes("RESOURCE_EXHAUSTED") || message.includes("429")) {
        res.status(429).json({
          error: "Gemini API rate limit or quota exceeded. Please wait a moment and try again.",
        });
        return;
      }

      res.status(500).json({
        error: `Resume extraction failed: ${message}`,
      });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      const indexPath = path.join(distDir, "index.html");
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send("Build output not found. Run npm run build first.");
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`TalentMatch AI server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start TalentMatch AI server:", err);
  process.exit(1);
});
