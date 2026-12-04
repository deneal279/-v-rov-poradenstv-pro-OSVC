/**
 * Kódy právních forem (číselník PravniForma, ČSÚ). ARES vrací v poli `pravniForma` jen kód.
 * [OVĚŘIT] proti číselníku ARES (ciselniky-nazevniky) – zde jen nejčastější formy.
 */
export const LEGAL_FORMS: Record<string, string> = {
  "101": "Fyzická osoba podnikající dle živnostenského zákona",
  "105": "Fyzická osoba podnikající dle jiného zákona",
  "107": "Zemědělský podnikatel – fyzická osoba",
  "111": "Veřejná obchodní společnost",
  "112": "Společnost s ručením omezeným",
  "113": "Komanditní společnost",
  "121": "Akciová společnost",
  "205": "Družstvo",
  "141": "Obecně prospěšná společnost",
  "706": "Spolek",
  "325": "Organizační složka státu",
  "331": "Příspěvková organizace",
  "801": "Obec",
};

export type LegalFormGroup = "osvc" | "sro" | "as" | "jina_po";

export function legalFormLabel(code: string | null | undefined) {
  if (!code) return "Neuvedeno";
  return LEGAL_FORMS[code] ?? `Právní forma (kód ${code})`;
}

/** Fyzické osoby mají v číselníku kódy 1xx s druhou číslicí 0 [OVĚŘIT]. */
export function legalFormGroup(code: string | null | undefined): LegalFormGroup {
  if (!code) return "jina_po";
  if (/^10\d$/.test(code)) return "osvc";
  if (code === "112") return "sro";
  if (code === "121") return "as";
  return "jina_po";
}
