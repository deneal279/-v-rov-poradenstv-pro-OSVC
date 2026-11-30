import type { LoanPurpose } from "./config";

/**
 * Detekce možného spotřebitelského účelu (CLAUDE.md: případ označit a nepokračovat automaticky).
 * Deterministická pravidla, žádná AI. Výsledek je jen PŘÍZNAK pro poradce – nic nezamítá.
 * [DOPLNIT s garantem] seznam výrazů průběžně doplňovat podle praxe.
 */

type Rule = { pattern: RegExp; reason: string };

/** Výrazy ukazující na osobní spotřebu (porovnává se bez diakritiky, malými písmeny). */
const RULES: Rule[] = [
  { pattern: /\b(dovolen\w*|zajezd\w*|cestovan\w*)/, reason: "dovolená nebo cestování" },
  { pattern: /\b(svatb\w*|oslav\w*|narozenin\w*)/, reason: "rodinná událost" },
  {
    pattern:
      /\b(rodinn\w* (aut\w*|vuz\w*|dum|domu|bydlen\w*)|pro (manzel\w*|rodin\w*|deti|syna|dceru))/,
    reason: "potřeby rodiny",
  },
  {
    pattern:
      /\b(vlastni(ho)? bydlen\w*|hypotek\w* na (byt|dum|bydlen\w*)|koupi? bytu pro|byt pro (me|nas|rodinu)|nas dum|rodinny dum)/,
    reason: "vlastní bydlení",
  },
  {
    pattern: /\b(spotrebic\w*|televiz\w*|kuchyn\w* domu|nabytek do bytu|vybaven\w* bytu)/,
    reason: "vybavení domácnosti",
  },
  {
    pattern: /\b(osobni (potreb\w*|ucel\w*|vydaj\w*)|soukrom\w* (ucel\w*|potreb\w*|vydaj\w*))/,
    reason: "osobní potřeba",
  },
  {
    pattern:
      /\b(splat\w* (kreditk\w*|kontokorent\w* na osobnim|pujck\w* (od|na) (osobni|spotrebitel\w*)))/,
    reason: "splacení osobního dluhu",
  },
  { pattern: /\b(skolne|studium (ditete|syna|dcery))/, reason: "vzdělání v rodině" },
];

export function normalizeText(text: string) {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}

export type ConsumerPurposeCheck = { flagged: boolean; reasons: string[] };

export function detectConsumerPurpose(input: {
  purpose: LoanPurpose | null;
  description: string;
}): ConsumerPurposeCheck {
  const reasons: string[] = [];
  if (input.purpose === "osobni") reasons.push("vybrán osobní účel");
  const text = normalizeText(input.description);
  for (const rule of RULES) {
    if (rule.pattern.test(text) && !reasons.includes(rule.reason)) reasons.push(rule.reason);
  }
  return { flagged: reasons.length > 0, reasons };
}
