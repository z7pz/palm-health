import { GoogleGenAI } from "@google/genai";
import sharp from "sharp";
import {
  DiagnosisResultSchema,
  GEMINI_DIAGNOSIS_RESPONSE_SCHEMA,
} from "./schema.js";
import {
  DISEASE_DETECTION_SYSTEM_INSTRUCTION,
  buildUserPrompt,
} from "./prompts.js";
import type {
  AnalysisContext,
  AnalysisResult,
  DiseaseDetectionProvider,
} from "./types.js";

export interface GeminiProviderOptions {
  apiKey: string;
  model?: string;
  /** Longest edge of the image sent to Gemini (kept small to control token cost). */
  maxImageDimension?: number;
  /** Generation temperature. Disease detection benefits from low values. */
  temperature?: number;
}

const DEFAULT_MODEL = "gemini-2.5-pro";
const DEFAULT_MAX_DIM = 1024;
const DEFAULT_TEMPERATURE = 0.2;

export class GeminiProvider implements DiseaseDetectionProvider {
  readonly providerName: string;
  private readonly ai: GoogleGenAI;
  private readonly model: string;
  private readonly maxImageDimension: number;
  private readonly temperature: number;

  constructor(opts: GeminiProviderOptions) {
    if (!opts.apiKey) {
      throw new Error("GeminiProvider: apiKey is required");
    }
    this.ai = new GoogleGenAI({ apiKey: opts.apiKey });
    this.model = opts.model ?? DEFAULT_MODEL;
    this.providerName = this.model;
    this.maxImageDimension = opts.maxImageDimension ?? DEFAULT_MAX_DIM;
    this.temperature = opts.temperature ?? DEFAULT_TEMPERATURE;
  }

  async analyzeImage(
    imageBuffer: Buffer,
    context?: AnalysisContext,
  ): Promise<AnalysisResult> {
    const processed = await sharp(imageBuffer)
      .rotate() // honor EXIF orientation
      .resize(this.maxImageDimension, this.maxImageDimension, {
        fit: "inside",
        withoutEnlargement: true,
      })
      .jpeg({ quality: 85 })
      .toBuffer();

    const base64 = processed.toString("base64");

    const response = await this.ai.models.generateContent({
      model: this.model,
      contents: [
        {
          role: "user",
          parts: [
            { inlineData: { mimeType: "image/jpeg", data: base64 } },
            { text: buildUserPrompt(context) },
          ],
        },
      ],
      config: {
        systemInstruction: DISEASE_DETECTION_SYSTEM_INSTRUCTION,
        responseMimeType: "application/json",
        responseSchema: GEMINI_DIAGNOSIS_RESPONSE_SCHEMA,
        temperature: this.temperature,
      },
    });

    const text = extractText(response);
    if (!text) {
      throw new Error(
        `GeminiProvider: model returned no text. finishReason=${getFinishReason(response) ?? "unknown"}`,
      );
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch (err) {
      throw new Error(
        `GeminiProvider: response was not valid JSON: ${(err as Error).message}\nRaw: ${text}`,
      );
    }

    const validated = DiagnosisResultSchema.parse(parsed);

    return {
      result: validated,
      provider: this.model,
      rawResponse: response,
    };
  }
}

// The @google/genai SDK exposes `response.text` as a getter, but its presence
// has shifted across versions. Read defensively so a minor SDK bump doesn't
// silently break image analysis.
function extractText(response: unknown): string | undefined {
  if (!response || typeof response !== "object") return undefined;
  const r = response as { text?: unknown; candidates?: unknown };

  if (typeof r.text === "string") return r.text;
  if (typeof r.text === "function") {
    try {
      const v = (r.text as () => unknown)();
      if (typeof v === "string") return v;
    } catch {
      // fall through
    }
  }

  if (Array.isArray(r.candidates) && r.candidates.length > 0) {
    const first = r.candidates[0] as { content?: { parts?: unknown[] } };
    const parts = first?.content?.parts;
    if (Array.isArray(parts)) {
      for (const part of parts) {
        if (
          part &&
          typeof part === "object" &&
          "text" in part &&
          typeof (part as { text: unknown }).text === "string"
        ) {
          return (part as { text: string }).text;
        }
      }
    }
  }

  return undefined;
}

function getFinishReason(response: unknown): string | undefined {
  if (!response || typeof response !== "object") return undefined;
  const candidates = (response as { candidates?: unknown }).candidates;
  if (!Array.isArray(candidates) || candidates.length === 0) return undefined;
  const first = candidates[0] as { finishReason?: unknown };
  return typeof first?.finishReason === "string" ? first.finishReason : undefined;
}
