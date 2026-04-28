import { z } from "zod";
import { DISEASE_CODES, URGENCY_LEVELS } from "./types.js";

// Zod schema for the parsed AI response. Used as defense-in-depth
// even though Gemini is also constrained by `responseSchema` below.
export const DiagnosisResultSchema = z.object({
  diseaseCode: z.enum(DISEASE_CODES),
  diseaseNameEn: z.string().min(1),
  diseaseNameAr: z.string().min(1),
  confidence: z.number().min(0).max(100),
  severity: z.number().int().min(0).max(5),
  affectedArea: z.string(),
  recommendation: z.string(),
  urgency: z.enum(URGENCY_LEVELS),
});

export type DiagnosisResultParsed = z.infer<typeof DiagnosisResultSchema>;

// Gemini `responseSchema` (subset of OpenAPI 3.0 schema). Sent to the
// model so it returns JSON matching this exact shape. Keep in sync with
// DiagnosisResultSchema above.
export const GEMINI_DIAGNOSIS_RESPONSE_SCHEMA = {
  type: "OBJECT",
  required: [
    "diseaseCode",
    "diseaseNameEn",
    "diseaseNameAr",
    "confidence",
    "severity",
    "affectedArea",
    "recommendation",
    "urgency",
  ],
  properties: {
    diseaseCode: {
      type: "STRING",
      enum: [...DISEASE_CODES],
      description: "One of the fixed disease codes.",
    },
    diseaseNameEn: {
      type: "STRING",
      description: "English name of the disease/condition.",
    },
    diseaseNameAr: {
      type: "STRING",
      description: "Arabic name of the disease/condition.",
    },
    confidence: {
      type: "NUMBER",
      description: "Confidence in the diagnosis, 0 to 100.",
    },
    severity: {
      type: "INTEGER",
      description: "Severity 1–5 for diseases, 0 for HEALTHY or UNKNOWN.",
    },
    affectedArea: {
      type: "STRING",
      description: "Brief Arabic description of what is visible in the image.",
    },
    recommendation: {
      type: "STRING",
      description: "Practical Arabic recommendation for the farmer/engineer.",
    },
    urgency: {
      type: "STRING",
      enum: [...URGENCY_LEVELS],
      description: "How urgently action should be taken.",
    },
  },
} as const;
