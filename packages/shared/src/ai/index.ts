import { GeminiProvider } from "./gemini-provider.js";
import type { DiseaseDetectionProvider } from "./types.js";

export type ProviderName = "gemini";

export interface CreateProviderOptions {
  /** Provider to instantiate. Defaults to "gemini". */
  provider?: ProviderName;
  /** API key. Falls back to GEMINI_API_KEY env var for the gemini provider. */
  apiKey?: string;
  /** Model identifier. Falls back to GEMINI_MODEL env var, then "gemini-2.5-pro". */
  model?: string;
}

/**
 * Factory that returns a configured `DiseaseDetectionProvider`. Callers should
 * depend on the interface — never on a concrete provider class — so we can
 * swap to a custom fine-tuned model later without touching the API or web app.
 */
export function createDiseaseDetectionProvider(
  opts: CreateProviderOptions = {},
): DiseaseDetectionProvider {
  const provider = opts.provider ?? "gemini";

  switch (provider) {
    case "gemini": {
      const apiKey = opts.apiKey ?? process.env.GEMINI_API_KEY;
      if (!apiKey) {
        throw new Error(
          "createDiseaseDetectionProvider: GEMINI_API_KEY is not set (and no apiKey was passed)",
        );
      }
      const model = opts.model ?? process.env.GEMINI_MODEL ?? "gemini-2.5-pro";
      return new GeminiProvider({ apiKey, model });
    }
    default: {
      const exhaustive: never = provider;
      throw new Error(`createDiseaseDetectionProvider: unknown provider "${exhaustive}"`);
    }
  }
}

export * from "./types.js";
export {
  DiagnosisResultSchema,
  GEMINI_DIAGNOSIS_RESPONSE_SCHEMA,
} from "./schema.js";
export type { DiagnosisResultParsed } from "./schema.js";
export {
  DISEASE_DETECTION_SYSTEM_INSTRUCTION,
  buildUserPrompt,
} from "./prompts.js";
export { GeminiProvider } from "./gemini-provider.js";
