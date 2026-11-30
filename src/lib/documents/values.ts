/** Převod české částky z pole opravy: „1 250 000“, „-120 000,50“, „1250000“. null = neplatné. */
export function parseAmountInput(raw: string): number | null {
  const cleaned = raw
    .replace(/[\s ]/g, "")
    .replace(/kč$/i, "")
    .replace(/−/g, "-")
    .replace(",", ".");
  if (!/^-?\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const value = Number(cleaned);
  return Math.abs(value) > 1e12 ? null : value;
}

export const LOW_CONFIDENCE = 0.8;
