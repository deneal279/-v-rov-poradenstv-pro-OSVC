import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { normalizeText } from "@/lib/scoring/consumer-purpose";
import type { DocType } from "@/lib/documents/types";
import { detectInjection } from "./injection";
import type { ExtractionModel, ModelCall, ModelDocument } from "./model";
import type { Usage } from "./pricing";
import { FIELDS, type Classification, type Extraction } from "./schemas";

/**
 * Náhrada modelu pro demo a testy (bez sítě a bez klíče).
 * - CSV/XLSX: jednoduchá pravidla (klíčová slova → číslo na stejném řádku), řádky s pokyny pro AI přeskakuje.
 * - PDF/obrázky: jen fiktivní vzorové dokumenty z `fixtures/dokumenty` (připravené výstupy podle sha256);
 *   u ostatních souborů hodnoty nevrací (ruční zadání).
 * NENÍ to náhrada skutečného modelu – přesnost se měří skriptem `npm run eval:extraction` s Claude API.
 */

export const DEMO_MODEL_ID = "demo-pravidla";
const FIXTURE_DIR = join(process.cwd(), "fixtures/dokumenty");

const usage = (doc: ModelDocument): Usage => ({
  model: DEMO_MODEL_ID,
  inputTokens:
    doc.kind === "text" ? Math.ceil(doc.text.length / 4) : Math.ceil(doc.base64.length / 6),
  outputTokens: 300,
  cacheCreationInputTokens: 0,
  cacheReadInputTokens: 0,
});

type Canned = { classification: Classification; extraction: Extraction };
let cannedCache: Map<string, Canned> | null = null;
function canned(): Map<string, Canned> {
  if (cannedCache) return cannedCache;
  cannedCache = new Map();
  if (!existsSync(FIXTURE_DIR)) return cannedCache;
  for (const file of readdirSync(FIXTURE_DIR)) {
    if (!file.endsWith(".demo.json")) continue;
    const source = join(FIXTURE_DIR, file.replace(/\.demo\.json$/, ""));
    if (!existsSync(source)) continue;
    const sha = createHash("sha256").update(readFileSync(source)).digest("hex");
    cannedCache.set(sha, JSON.parse(readFileSync(join(FIXTURE_DIR, file), "utf8")) as Canned);
  }
  return cannedCache;
}
const shaOf = (doc: ModelDocument) =>
  doc.kind === "text"
    ? null
    : createHash("sha256").update(Buffer.from(doc.base64, "base64")).digest("hex");

const TYPE_KEYWORDS: Record<Exclude<DocType, "ostatni">, string[]> = {
  danove_priznani: ["priznani k dani", "danove priznani", "dilci zaklad dane"],
  rozvaha: ["rozvaha", "aktiva celkem", "pasiva celkem"],
  vysledovka: ["vykaz zisku", "vysledovka", "provozni vysledek"],
  vypis_z_uctu: ["vypis z uctu", "pocatecni zustatek", "konecny zustatek"],
  prehled_uveru: ["prehled uveru", "leasing", "splatkovy kalendar"],
  nabidka_faktura: ["nabidka", "faktura", "cena bez dph"],
};

const FIELD_KEYWORDS: Record<string, string[]> = {
  obrat: ["trzby", "prijmy celkem", "vynosy celkem", "uhrn prijmu", "obrat"],
  zaklad_dane: ["zaklad dane"],
  vysledek_hospodareni: ["vysledek hospodareni pred zdanenim"],
  vysledek_po_zdaneni: ["vysledek hospodareni za ucetni obdobi"],
  provozni_vysledek: ["provozni vysledek"],
  dan: ["dan celkem", "dan z prijmu"],
  odpisy: ["odpisy", "upravy hodnot dlouhodobeho"],
  nakladove_uroky: ["nakladove uroky"],
  aktiva_celkem: ["aktiva celkem"],
  vlastni_kapital: ["vlastni kapital"],
  zavazky_celkem: ["cizi zdroje", "zavazky celkem"],
  bankovni_uvery: ["zavazky k uverovym institucim", "bankovni uvery"],
  penezni_prostredky: ["penezni prostredky"],
  pocatecni_zustatek: ["pocatecni zustatek"],
  konecny_zustatek: ["konecny zustatek"],
  prumerny_zustatek: ["prumerny zustatek"],
  prijmy_celkem: ["prijmy celkem", "pripsano celkem", "kreditni obraty"],
  vydaje_celkem: ["vydaje celkem", "odepsano celkem", "debetni obraty"],
  mesicni_splatky: ["splatky uveru celkem", "mesicni splatky celkem", "splatky celkem"],
  zustatek_uveru: ["zustatek uveru celkem", "zustatek celkem"],
  pocet_uveru: ["pocet uveru"],
  cena_bez_dph: ["cena bez dph", "celkem bez dph"],
  cena_s_dph: ["cena s dph", "celkem s dph"],
  dodavatel: ["dodavatel"],
  predmet: ["predmet"],
};

const NUMBER = /-?\d{1,3}(?:[  ]\d{3})+(?:,\d+)?|-?\d+(?:,\d+)?/g;
export function parseCzechNumber(raw: string): number {
  return Number(raw.replace(/[  ]/g, "").replace(",", "."));
}

function findNumberAfter(line: string, from: number): number | null {
  const tail = line.slice(from);
  const candidates = [...tail.matchAll(NUMBER)].map((m) => m[0].trim());
  // Roky (např. 2025) přeskočíme, pokud je na řádku i jiné číslo.
  const nonYears = candidates.filter((c) => !/^(19|20)\d{2}$/.test(c));
  const pick = nonYears[0] ?? null;
  return pick === null ? null : parseCzechNumber(pick);
}

function textLines(text: string) {
  return text
    .split(/\r?\n/)
    .map((raw) => ({ raw: raw.trim(), norm: normalizeText(raw) }))
    .filter((l) => l.raw.length > 0);
}

function classifyText(text: string, filename: string): Classification {
  const norm = normalizeText(`${filename} ${text}`);
  let best: DocType = "ostatni";
  let bestScore = 0;
  for (const [type, words] of Object.entries(TYPE_KEYWORDS)) {
    const score = words.filter((w) => norm.includes(w)).length;
    if (score > bestScore) {
      best = type as DocType;
      bestScore = score;
    }
  }
  const month = norm.match(/\b(\d{1,2})[/.-](20\d{2})\b/);
  const period = month
    ? `${Number(month[1])}/${month[2]}`
    : (norm.match(/\b(20\d{2})\b/)?.[1] ?? null);
  return {
    document_type: best,
    confidence: bestScore >= 2 ? 0.92 : bestScore === 1 ? 0.6 : 0.3,
    period_label: period,
    suspicious_instructions_found: detectInjection(text).length > 0,
  };
}

function extractText(text: string, type: DocType, period: string | null): Extraction {
  const lines = textLines(text);
  const clean = lines.filter((l) => detectInjection(l.raw).length === 0);
  const fields: Extraction["fields"] = {};
  for (const field of FIELDS[type]) {
    const words = FIELD_KEYWORDS[field.key] ?? [];
    const hits = clean.filter((l) => words.some((w) => l.norm.includes(w)));
    const hit = hits[0];
    if (!hit) {
      fields[field.key] = { value: null, page: null, quote: null, confidence: 0 };
      continue;
    }
    const word = words.find((w) => hit.norm.includes(w))!;
    let value: number | string | null;
    if (field.unit === "text") {
      const parts = hit.raw
        .split(/[;:,\t]/)
        .map((p) => p.trim())
        .filter(Boolean);
      value = parts.length > 1 ? parts.slice(1).join(", ") : null;
    } else {
      value = findNumberAfter(hit.norm, hit.norm.indexOf(word) + word.length);
    }
    fields[field.key] = {
      value,
      page: null,
      quote: value === null ? null : hit.raw.slice(0, 200),
      confidence: value === null ? 0 : hits.length > 1 ? 0.62 : 0.95,
    };
  }
  return {
    period_label: period,
    fields,
    suspicious_instructions_found: lines.length !== clean.length,
    unreadable: false,
  };
}

export function createDemoModel(): ExtractionModel {
  return {
    async classify(doc): Promise<ModelCall<Classification>> {
      if (doc.kind === "text")
        return { outcome: "ok", data: classifyText(doc.text, doc.filename), usage: usage(doc) };
      const known = canned().get(shaOf(doc)!);
      if (known) return { outcome: "ok", data: known.classification, usage: usage(doc) };
      const byName = classifyText("", doc.filename);
      return {
        outcome: "ok",
        data: { ...byName, confidence: Math.min(byName.confidence, 0.4) },
        usage: usage(doc),
      };
    },
    async extract(doc, type): Promise<ModelCall<unknown>> {
      if (doc.kind === "text") {
        const period = classifyText(doc.text, doc.filename).period_label;
        return { outcome: "ok", data: extractText(doc.text, type, period), usage: usage(doc) };
      }
      const known = canned().get(shaOf(doc)!);
      if (known && known.classification.document_type === type)
        return { outcome: "ok", data: known.extraction, usage: usage(doc) };
      // Neznámé PDF/foto: demo obsah nečte → prázdné hodnoty, uživatel doplní ručně.
      const fields = Object.fromEntries(
        FIELDS[type].map((f) => [f.key, { value: null, page: null, quote: null, confidence: 0 }]),
      );
      return {
        outcome: "ok",
        data: {
          period_label: null,
          fields,
          suspicious_instructions_found: false,
          unreadable: false,
        },
        usage: usage(doc),
        note: "V ukázkovém režimu se z vlastních PDF a fotek čísla nečtou. Vyzkoušejte vzorové dokumenty, nebo hodnoty doplňte ručně.",
      };
    },
  };
}
