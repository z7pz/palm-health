// CLI smoke test for the AI provider.
//
// Usage:
//   pnpm --filter @palm-health/shared test:ai <path-to-image>
// or:
//   pnpm test:ai <path-to-image>     (from repo root, see top-level package.json)
//
// Loads .env from the repo root, instantiates the configured provider
// (defaults to Gemini), runs analyzeImage on the supplied image, and prints
// the structured diagnosis. The full raw response is hidden from stdout but
// available behind --raw.

import { config as loadDotenv } from "dotenv";
import { readFileSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createDiseaseDetectionProvider } from "../src/ai/index.js";

// Load .env from the repo root (three levels up from this script).
const scriptDir = dirname(fileURLToPath(import.meta.url));
loadDotenv({ path: resolve(scriptDir, "../../..", ".env") });
console.log("wtf?")
async function main() {
  const args = process.argv.slice(2);
  const showRaw = args.includes("--raw");
  const imageArg = args.find((a) => !a.startsWith("--"));

  if (!imageArg) {
    console.error("Usage: tsx scripts/test-ai.ts <image-path> [--raw]");
    process.exit(1);
  }

  const imagePath = resolve(imageArg);
  if (!existsSync(imagePath)) {
    console.error(`Image not found: ${imagePath}`);
    process.exit(1);
  }

  const buffer = readFileSync(imagePath);
  const provider = createDiseaseDetectionProvider();

  console.log(`provider:    ${provider.providerName}`);
  console.log(`image:       ${imagePath} (${buffer.length} bytes)`);
  console.log("analyzing…\n");

  const start = Date.now();
  const { result, rawResponse } = await provider.analyzeImage(buffer, {
    treeNumber: "TEST-001",
    variety: "Khastawi",
    orchardLocation: "Karbala",
  });
  const elapsedMs = Date.now() - start;

  console.log("=== Diagnosis ===");
  console.log(JSON.stringify(result, null, 2));
  console.log(`\nelapsed: ${elapsedMs} ms`);

  if (showRaw) {
    console.log("\n=== Raw response ===");
    console.log(JSON.stringify(rawResponse, null, 2));
  }
}

main().catch((err) => {
  console.error("\ntest-ai failed:");
  console.error(err);
  process.exit(1);
});
