import { allowedNumbers, type ExplanationFacts } from "@/lib/analysis/explanation";
import { formatCzk } from "@/lib/format";

/** Fakta pro návrh textů balíčku – jen to, co víme z registru, potvrzených dokumentů a zadání. */
export type PackageFacts = {
  nazev: string;
  ico: string;
  pravni_forma: string;
  sidlo: string | null;
  rok_vzniku: string | null;
  obor: string | null;
  ucel: string;
  popis_od_firmy: string | null;
  pozadovana_castka: string | null;
  investice: {
    predmet: string | null;
    dodavatel: string | null;
    cena_bez_dph: string | null;
    vlastni_zdroje: string | null;
  } | null;
  cisla: Array<{ rok: string; trzby: string | null; ebitda: string | null; zisk: string | null }>;
  splatnost: string | null;
  mesicni_splatka: string | null;
};

export const PLACEHOLDER_RE = /\[Doplňte[^\]]*\]/;

const sentences = (text: string) =>
  text.split(/(?<=[.!?])\s+(?=[A-ZÁČĎÉĚÍŇÓŘŠŤÚŮÝŽ[])/).filter((s) => s.trim());

/** Kontrola návrhu AI: žádná čísla mimo fakta, žádné sliby a banky, rozumná délka. */
export function checkDraft(text: string, facts: PackageFacts, forbiddenTerms: string[]) {
  const problems: string[] = [];
  const count = sentences(text).length;
  if (count < 2 || count > 8) problems.push(`Počet vět ${count} (má být 2–8).`);
  if (text.length > 1500) problems.push("Text je příliš dlouhý.");
  const allowed = allowedNumbers(facts as unknown as ExplanationFacts);
  for (const raw of text.replace(PLACEHOLDER_RE, "").match(/\d(?:[\d\s  .,]*\d)?/g) ?? []) {
    const n = raw.replace(/[\s  ]/g, "").replace(/\.$/, "");
    if (!(/^\d+$/.test(n) && Number(n) <= 12) && !allowed.has(n))
      problems.push(`Číslo „${raw.trim()}“ není v datech.`);
  }
  const lower = text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  for (const t of forbiddenTerms)
    if (lower.includes(t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()))
      problems.push(`Zakázaný výraz „${t}“.`);
  return problems;
}

/** Šablona (demo, výpadek AI). Chybějící fakta nechá jako výzvu k doplnění v hranatých závorkách. */
export function templateTexts(f: PackageFacts) {
  const latest = f.cisla[0];
  const company = [
    `${f.nazev} (IČO ${f.ico}) je ${f.pravni_forma.toLowerCase()}${f.sidlo ? ` se sídlem ${f.sidlo}` : ""}${f.rok_vzniku ? ` a podniká od roku ${f.rok_vzniku}` : ""}.`,
    f.obor
      ? `Hlavním oborem činnosti je ${f.obor.toLowerCase()}.`
      : "[Doplňte: čím se firma zabývá – hlavní produkty nebo služby.]",
    latest?.trzby
      ? `Za rok ${latest.rok} dosáhla tržeb ${latest.trzby}${latest.ebitda ? ` a provozního zisku (EBITDA) ${latest.ebitda}` : ""}.`
      : null,
    "[Doplňte: hlavní zákazníci, počet zaměstnanců a čím se odlišujete od konkurence.]",
  ]
    .filter(Boolean)
    .join(" ");
  const inv = f.investice;
  const purpose = [
    `Úvěr${f.pozadovana_castka ? ` ve výši ${f.pozadovana_castka}` : ""} chceme použít na: ${f.ucel.toLowerCase()}.`,
    f.popis_od_firmy ? f.popis_od_firmy.trim().replace(/([^.!?])$/, "$1.") : null,
    inv?.predmet
      ? `Pořizujeme ${inv.predmet}${inv.dodavatel ? ` od dodavatele ${inv.dodavatel}` : ""}${inv.cena_bez_dph ? ` za ${inv.cena_bez_dph} bez DPH` : ""}.`
      : null,
    inv?.vlastni_zdroje ? `Z vlastních zdrojů uhradíme ${inv.vlastni_zdroje}.` : null,
    f.mesicni_splatka && f.splatnost
      ? `Splácet budeme z provozního cashflow, orientační splátka je ${f.mesicni_splatka} měsíčně po dobu ${f.splatnost}.`
      : "Splácet budeme z provozního cashflow.",
    "[Doplňte: jak investice nebo peníze pomohou firmě – např. vyšší kapacita, úspora nákladů, nové zakázky.]",
  ]
    .filter(Boolean)
    .join(" ");
  return { companySummary: company, purposeText: purpose };
}

export const czk = (n: number | null | undefined) =>
  n === null || n === undefined ? null : formatCzk(Math.round(n));
