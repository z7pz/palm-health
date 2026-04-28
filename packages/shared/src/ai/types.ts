// Provider-agnostic types for the disease-detection AI layer.
// Implementations live in sibling files (gemini-provider.ts now,
// custom-model-provider.ts later). Nothing here should mention Gemini.

export const DISEASE_CODES = [
  "DUBAS_BUG",
  "STEM_BORER",
  "RED_WEEVIL",
  "IRON_DEFICIENCY",
  "POTASSIUM_DEFICIENCY",
  "BAYOUD",
  "HEALTHY",
  "UNKNOWN",
] as const;

export type DiseaseCode = (typeof DISEASE_CODES)[number];

export const URGENCY_LEVELS = ["LOW", "MEDIUM", "HIGH", "CRITICAL"] as const;
export type Urgency = (typeof URGENCY_LEVELS)[number];

export interface DiagnosisResult {
  diseaseCode: DiseaseCode;
  diseaseNameEn: string;
  diseaseNameAr: string;
  /** 0–100. */
  confidence: number;
  /** 1–5 for diseases; 0 for HEALTHY / UNKNOWN. */
  severity: number;
  /** Short Arabic description of what is visible in the image. */
  affectedArea: string;
  /** Practical Arabic recommendation tailored to Iraqi farming conditions. */
  recommendation: string;
  urgency: Urgency;
}

/** Optional context the caller can pass to enrich the prompt. */
export interface AnalysisContext {
  treeNumber?: string;
  variety?: string;
  orchardLocation?: string;
  capturedAt?: Date;
}

export interface AnalysisResult {
  result: DiagnosisResult;
  /** Provider/model identifier to persist in `Diagnosis.aiProvider`. */
  provider: string;
  /** Full provider response, stored in `Diagnosis.aiRawResponse` for debugging + future training. */
  rawResponse: unknown;
}

export interface DiseaseDetectionProvider {
  readonly providerName: string;
  analyzeImage(imageBuffer: Buffer, context?: AnalysisContext): Promise<AnalysisResult>;
}
