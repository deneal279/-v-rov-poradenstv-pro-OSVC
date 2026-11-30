import "server-only";
import { isDemo } from "../config";
import type { ExtractionModel } from "./model";

/** Produkce: Claude API (klíč jen v env na serveru). Demo bez klíče: pravidlový model. */
export async function getExtractionModel(): Promise<ExtractionModel | null> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (apiKey) {
    const { createAnthropicModel } = await import("./anthropic-model");
    return createAnthropicModel({ apiKey });
  }
  if (isDemo || process.env.NODE_ENV === "test") {
    const { createDemoModel } = await import("./demo-model");
    return createDemoModel();
  }
  return null;
}
