/**
 * České formáty čísel, částek a dat.
 * Výstup používá nedělitelné mezery (U+00A0), aby se částka nikdy nezalomila.
 */

const LOCALE = "cs-CZ";

const czkFormatter = new Intl.NumberFormat(LOCALE, {
  style: "currency",
  currency: "CZK",
  maximumFractionDigits: 0,
});

const czkFormatterDecimals = new Intl.NumberFormat(LOCALE, {
  style: "currency",
  currency: "CZK",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const integerFormatter = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 });

const dateFormatter = new Intl.DateTimeFormat(LOCALE, {
  day: "numeric",
  month: "numeric",
  year: "numeric",
  timeZone: "Europe/Prague",
});

const dateTimeFormatter = new Intl.DateTimeFormat(LOCALE, {
  day: "numeric",
  month: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Europe/Prague",
});

/** Sjednotí mezery na U+00A0 (Intl v různých prostředích vrací i U+202F). */
function nbsp(value: string) {
  return value.replace(/[   ]/g, " ");
}

/** 1250000 → „1 250 000 Kč“ */
export function formatCzk(value: number, options?: { decimals?: boolean }) {
  const formatter = options?.decimals ? czkFormatterDecimals : czkFormatter;
  return nbsp(formatter.format(value));
}

/** 1200000, 1800000 → „1 200 000 – 1 800 000 Kč“ */
export function formatCzkRange(min: number, max: number) {
  if (min === max) return formatCzk(min);
  return `${formatNumber(min)} – ${formatNumber(max)} Kč`;
}

/** 1250000 → „1 250 000“ */
export function formatNumber(value: number) {
  return nbsp(integerFormatter.format(value));
}

/** 1.25 → „1,25“; počet desetinných míst lze nastavit. */
export function formatDecimal(value: number, fractionDigits = 2) {
  return nbsp(
    new Intl.NumberFormat(LOCALE, {
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    }).format(value),
  );
}

/** 0.125 → „12,5 %“ */
export function formatPercent(ratio: number, fractionDigits = 1) {
  return nbsp(
    new Intl.NumberFormat(LOCALE, {
      style: "percent",
      minimumFractionDigits: 0,
      maximumFractionDigits: fractionDigits,
    }).format(ratio),
  );
}

/** → „30. 11. 2026“ */
export function formatDate(value: Date | string) {
  return nbsp(dateFormatter.format(typeof value === "string" ? new Date(value) : value));
}

/** → „30. 11. 2026 14:05“ */
export function formatDateTime(value: Date | string) {
  return nbsp(dateTimeFormatter.format(typeof value === "string" ? new Date(value) : value));
}

/**
 * Převede text zadaný uživatelem na celé číslo v Kč.
 * Přijímá mezery, nedělitelné mezery, tečky jako oddělovače tisíců a „Kč“.
 * „1 250 000 Kč“ → 1250000; prázdný nebo neplatný vstup → null.
 */
export function parseCzkInput(input: string): number | null {
  const digits = input.replace(/[^\d]/g, "");
  if (digits.length === 0) return null;
  const value = Number(digits);
  return Number.isSafeInteger(value) ? value : null;
}

/** Formát pro zobrazení v inputu během psaní: „1250000“ → „1 250 000“. */
export function formatCzkInput(input: string): string {
  const digits = input.replace(/[^\d]/g, "").replace(/^0+(?=\d)/, "");
  if (digits.length === 0) return "";
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}
