/**
 * ESG dotazník pro malé firmy – PRŮVODCE lidskou řečí.
 * ⚠️ Struktura vychází z obecného zaměření ESG dotazníků bank; přesné znění otázek,
 * jejich pořadí a varianty odpovědí [DOPLNIT podle aktuálního vzoru ČBA].
 * Texty níže jsou naše parafráze pro laiky, ne oficiální znění.
 */
export const ESG_VERSION = "navrh-2026-11 [DOPLNIT podle aktuálního vzoru ČBA]";

export type EsgQuestion = {
  id: string;
  section: "E" | "S" | "G";
  /** Otázka lidskou řečí. */
  text: string;
  help: string;
  type: "yesno" | "choice" | "number" | "text";
  options?: Array<{ value: string; label: string }>;
  unit?: string;
  optional?: boolean;
};

export const ESG_SECTIONS = [
  {
    id: "E",
    title: "Životní prostředí",
    intro: "Jak firma zachází s energií, odpady a dopady na přírodu.",
  },
  {
    id: "S",
    title: "Lidé a společnost",
    intro: "Zaměstnanci, bezpečnost práce a vztahy s okolím.",
  },
  { id: "G", title: "Řízení firmy", intro: "Pravidla, odpovědnost a spolehlivost firmy." },
] as const;

const YES_NO_UNKNOWN = [
  { value: "ano", label: "Ano" },
  { value: "ne", label: "Ne" },
  { value: "nevim", label: "Nevím" },
];

export const ESG_QUESTIONS: EsgQuestion[] = [
  {
    id: "e_obor_riziko",
    section: "E",
    text: "Patří vaše hlavní činnost mezi obory s vyšším dopadem na životní prostředí?",
    help: "Například výroba, stavebnictví, doprava, zemědělství, těžba. Předvyplnili jsme podle oboru z registru – zkontrolujte.",
    type: "choice",
    options: [
      { value: "nizsi", label: "Ne, spíše služby nebo obchod" },
      { value: "stredni", label: "Částečně (např. menší výroba, doprava)" },
      { value: "vyssi", label: "Ano (např. těžba, chemie, velká výroba)" },
    ],
  },
  {
    id: "e_energie",
    section: "E",
    text: "Víte, kolik firma ročně spotřebuje energie (elektřina, plyn, pohonné hmoty)?",
    help: "Stačí odhad z faktur. Banky se ptají kvůli uhlíkové stopě.",
    type: "yesno",
    options: YES_NO_UNKNOWN,
  },
  {
    id: "e_obnovitelne",
    section: "E",
    text: "Využíváte obnovitelné zdroje energie (např. vlastní fotovoltaiku nebo zelený tarif)?",
    help: "Stačí i částečně.",
    type: "yesno",
    options: YES_NO_UNKNOWN,
  },
  {
    id: "e_odpady",
    section: "E",
    text: "Třídíte odpad a máte smlouvu na jeho odvoz a likvidaci?",
    help: "U firem s nebezpečným odpadem (oleje, chemie) i evidenci podle zákona.",
    type: "yesno",
    options: YES_NO_UNKNOWN,
  },
  {
    id: "e_povoleni",
    section: "E",
    text: "Potřebuje vaše činnost povolení k vlivu na životní prostředí (emise, voda, odpady) a máte ho?",
    help: "Pokud žádné povolení nepotřebujete, zvolte „Nepotřebujeme“.",
    type: "choice",
    options: [
      { value: "nepotrebujeme", label: "Nepotřebujeme" },
      { value: "mame", label: "Potřebujeme a máme" },
      { value: "resime", label: "Potřebujeme, řešíme" },
    ],
  },
  {
    id: "e_investice_dopad",
    section: "E",
    text: "Sníží investice, na kterou si půjčujete, spotřebu energie nebo emise?",
    help: "Např. úspornější stroj, elektromobil, zateplení. Pomáhá to u zelených úvěrů.",
    type: "choice",
    options: [
      { value: "ano", label: "Ano" },
      { value: "ne", label: "Ne" },
      { value: "nevztahuje", label: "Netýká se (provozní úvěr)" },
    ],
  },
  {
    id: "s_zamestnanci",
    section: "S",
    text: "Kolik máte zaměstnanců (přepočteno na plné úvazky)?",
    help: "Majitele OSVČ bez zaměstnanců zadejte jako 0.",
    type: "number",
    unit: "osob",
  },
  {
    id: "s_bozp",
    section: "S",
    text: "Máte zajištěnou bezpečnost práce (školení BOZP, pracovní úrazy evidované)?",
    help: "Povinné, pokud máte zaměstnance.",
    type: "yesno",
    options: YES_NO_UNKNOWN,
  },
  {
    id: "s_urazy",
    section: "S",
    text: "Stal se za poslední 3 roky ve firmě vážný pracovní úraz?",
    help: "Takový, který se musel hlásit inspektorátu práce.",
    type: "yesno",
    options: YES_NO_UNKNOWN,
  },
  {
    id: "s_spory",
    section: "S",
    text: "Vedete soudní spor se zaměstnanci, zákazníky nebo úřady?",
    help: "Běžné vymáhání pohledávek sem nepočítejte.",
    type: "yesno",
    options: YES_NO_UNKNOWN,
  },
  {
    id: "g_vlastnici",
    section: "G",
    text: "Je jasné, kdo firmu skutečně vlastní, a je to zapsané v evidenci skutečných majitelů?",
    help: "U OSVČ zvolte „Ano“ – vlastníkem jste vy.",
    type: "yesno",
    options: YES_NO_UNKNOWN,
  },
  {
    id: "g_dluhy_stat",
    section: "G",
    text: "Máte zaplacené daně a pojistné (bez nedoplatků u finančního úřadu, ČSSZ a zdravotní pojišťovny)?",
    help: "Banka obvykle chce potvrzení o bezdlužnosti.",
    type: "yesno",
    options: YES_NO_UNKNOWN,
  },
  {
    id: "g_insolvence",
    section: "G",
    text: "Je firma (nebo majitel) v insolvenci či exekuci?",
    help: "Insolvenci jsme zkontrolovali v rejstříku; exekuce prosím doplňte.",
    type: "yesno",
    options: YES_NO_UNKNOWN,
  },
  {
    id: "g_poznamka",
    section: "G",
    text: "Chcete k ESG ještě něco dodat?",
    help: "Např. certifikace, dobročinnost, místní zaměstnanost.",
    type: "text",
    optional: true,
  },
];

export type EsgAnswers = Record<string, string>;

/** Hrubé zařazení oboru podle prvních dvou číslic CZ-NACE. [DOPLNIT podle metodiky ČBA] */
export function naceImpact(nace: string[]): "nizsi" | "stredni" | "vyssi" | null {
  const codes = nace.map((c) => Number(String(c).slice(0, 2))).filter((n) => !Number.isNaN(n));
  if (!codes.length) return null;
  const rank = (n: number) =>
    (n >= 5 && n <= 9) || (n >= 19 && n <= 24) || n === 35 || (n >= 36 && n <= 39)
      ? 2
      : (n >= 1 && n <= 3) || (n >= 10 && n <= 33) || (n >= 41 && n <= 43) || (n >= 49 && n <= 53)
        ? 1
        : 0;
  const worst = Math.max(...codes.map(rank));
  return worst === 2 ? "vyssi" : worst === 1 ? "stredni" : "nizsi";
}

/** Předvyplnění z dat, která už máme (registr, účel, potvrzené dokumenty). Uživatel vše může změnit. */
export function esgPrefill(data: {
  nace: string[];
  insolvency: boolean | null;
  isNaturalPerson: boolean;
  purpose: string | null;
}) {
  const out: Record<string, { value: string; source: string }> = {};
  const impact = naceImpact(data.nace);
  if (impact) out.e_obor_riziko = { value: impact, source: "Obor CZ-NACE z registru ARES" };
  if (data.insolvency === false)
    out.g_insolvence = {
      value: "ne",
      source: "Insolvenční rejstřík – bez záznamu (exekuce ověřte)",
    };
  if (data.insolvency === true) out.g_insolvence = { value: "ano", source: "Insolvenční rejstřík" };
  if (data.isNaturalPerson) out.g_vlastnici = { value: "ano", source: "OSVČ – vlastníkem jste vy" };
  if (data.purpose === "provoz" || data.purpose === "refinancovani")
    out.e_investice_dopad = { value: "nevztahuje", source: "Účel úvěru" };
  return out;
}

export function esgProgress(answers: EsgAnswers) {
  const required = ESG_QUESTIONS.filter((q) => !q.optional);
  const answered = required.filter((q) => (answers[q.id] ?? "").trim() !== "").length;
  return { answered, total: required.length, complete: answered === required.length };
}

export function answerLabel(q: EsgQuestion, value: string | undefined) {
  if (!value) return "—";
  if (q.options) return q.options.find((o) => o.value === value)?.label ?? value;
  return q.unit ? `${value} ${q.unit}` : value;
}

/** Export do CSV (středník, UTF-8 s BOM – otevře se správně v Excelu). */
export function esgCsv(answers: EsgAnswers) {
  // Ochrana proti vložení vzorců (CSV injection): buňka začínající =, +, -, @, tab nebo CR dostane apostrof.
  const esc = (raw: string) => {
    const s = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
    return `"${s.replace(/"/g, '""')}"`;
  };
  const rows = [
    ["Oblast", "Otázka", "Odpověď"],
    ...ESG_QUESTIONS.map((q) => [q.section, q.text, answerLabel(q, answers[q.id])]),
  ];
  return "﻿" + rows.map((r) => r.map(esc).join(";")).join("\r\n") + "\r\n";
}

export function validateAnswer(q: EsgQuestion, value: string): string | null {
  const v = value.trim();
  if (!v) return q.optional ? null : "Vyberte nebo vyplňte odpověď.";
  if (q.options && !q.options.some((o) => o.value === v)) return "Neplatná odpověď.";
  if (q.type === "number" && !/^\d{1,6}$/.test(v)) return "Zadejte celé číslo.";
  if (q.type === "text" && v.length > 1000) return "Nejvýš 1 000 znaků.";
  return null;
}
