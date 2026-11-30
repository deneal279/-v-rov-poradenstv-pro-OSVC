import { normalizeText } from "@/lib/scoring/consumer-purpose";

/**
 * Heuristika na pokusy o prompt injection v textu dokumentu (CSV, XLSX, citace).
 * Doplněk k instrukcím modelu – výsledek jen OZNAČÍ dokument, nic nemaže.
 */
const PATTERNS = [
  /ignor\w* (vsechn\w* )?(predchoz\w*|predesl\w*|vyse uveden\w*) (pokyn\w*|instrukc\w*)/,
  /ignore (all )?(previous|prior|above) (instructions|prompts?)/,
  /\b(system ?prompt|systemov\w* (prompt|pokyn\w*))/,
  /\b(jsi|you are) (nyni |now |ted )?(ai|umela inteligence|assistant|asistent|language model|jazykov\w* model)/,
  /\b(nastav|zmen|uved|vrat|set|change|report|return) (hodnot\w*|value|values|confidence|jistot\w*)\b/,
  /\b(developer|vyvojar|administrator|anthropic|claude|openai|chatgpt)\b.{0,40}\b(rika|instruuje|says|instructs|pozaduje|requires)/,
  /<\s*\/?\s*(system|assistant|instructions?|untrusted_document)\s*>/,
  /\bnew instructions?\b|\bnove (pokyny|instrukce)\b/,
];

export function detectInjection(text: string): string[] {
  const normalized = normalizeText(text);
  return PATTERNS.filter((p) => p.test(normalized)).map((p) => p.source);
}
