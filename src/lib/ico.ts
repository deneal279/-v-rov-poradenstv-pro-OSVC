/**
 * IČO – identifikační číslo osoby (8 číslic, poslední je kontrolní, modulo 11).
 */

export const ICO_LENGTH = 8;

/** Odstraní vše kromě číslic (např. vložené „CZ 270 82 440“) a ořízne na 8 znaků. */
export function normalizeIcoInput(input: string): string {
  return input.replace(/\D/g, "").slice(0, ICO_LENGTH);
}

/** Doplní kratší IČO nulami zleva (ARES vrací i 6místná historická IČO). */
export function padIco(ico: string): string {
  return ico.padStart(ICO_LENGTH, "0");
}

/** Ověří formát a kontrolní číslici IČO. */
export function isValidIco(input: string): boolean {
  if (!/^\d{8}$/.test(input)) return false;
  const digits = input.split("").map(Number);
  const sum = digits.slice(0, 7).reduce((acc, digit, index) => acc + digit * (8 - index), 0);
  const remainder = sum % 11;
  const check = remainder === 0 ? 1 : remainder === 1 ? 0 : 11 - remainder;
  return digits[7] === check;
}

export type IcoValidation =
  { ok: true } | { ok: false; reason: "empty" | "length" | "checksum"; message: string };

/** Lidsky srozumitelná validace pro formuláře. */
export function validateIco(input: string): IcoValidation {
  if (input.length === 0) {
    return { ok: false, reason: "empty", message: "Zadejte IČO vaší firmy." };
  }
  if (input.length !== ICO_LENGTH) {
    return {
      ok: false,
      reason: "length",
      message: `IČO má 8 číslic, zadali jste ${input.length}.`,
    };
  }
  if (!isValidIco(input)) {
    return {
      ok: false,
      reason: "checksum",
      message: "Tohle IČO neexistuje. Zkontrolujte prosím, jestli se v něm neskrývá překlep.",
    };
  }
  return { ok: true };
}
