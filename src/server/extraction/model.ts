import type { DocType } from "@/lib/documents/types";
import type { Usage } from "./pricing";
import type { Classification } from "./schemas";

/** Vstup pro model: PDF/obrázek jako binární data, tabulky jako text. */
export type ModelDocument =
  | { kind: "pdf"; base64: string; filename: string }
  | { kind: "image"; base64: string; mediaType: "image/jpeg" | "image/png"; filename: string }
  | { kind: "text"; text: string; filename: string };

export type ModelCall<T> =
  | { outcome: "ok"; data: T; usage: Usage; note?: string }
  | { outcome: "invalid_output" | "refusal" | "error"; error: string; usage: Usage | null };

/** Rozhraní modelu – produkce: Claude API; demo/testy: náhrada bez sítě. */
export interface ExtractionModel {
  classify(doc: ModelDocument): Promise<ModelCall<Classification>>;
  /** Vrací surová data – validaci dělá pipeline (Zod), ne model. */
  extract(doc: ModelDocument, type: DocType, attempt: number): Promise<ModelCall<unknown>>;
}
