export const DOC_TYPES = [
  "danove_priznani",
  "rozvaha",
  "vysledovka",
  "vypis_z_uctu",
  "prehled_uveru",
  "nabidka_faktura",
  "ostatni",
] as const;
export type DocType = (typeof DOC_TYPES)[number];

export const docTypeLabels: Record<DocType, string> = {
  danove_priznani: "Daňové přiznání",
  rozvaha: "Rozvaha",
  vysledovka: "Výkaz zisku a ztráty",
  vypis_z_uctu: "Výpis z účtu",
  prehled_uveru: "Přehled úvěrů a leasingů",
  nabidka_faktura: "Nabídka nebo faktura k investici",
  ostatni: "Ostatní",
};

export const ALLOWED_MIME = {
  "application/pdf": "PDF",
  "image/jpeg": "JPG",
  "image/png": "PNG",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "XLSX",
  "text/csv": "CSV",
} as const;
export type AllowedMime = keyof typeof ALLOWED_MIME;

/** [DOPLNIT] finální limit; Vercel omezuje tělo požadavku na ~4,5 MB – viz docs/dokumenty.md. */
export const MAX_UPLOAD_BYTES = Number(process.env.MAX_UPLOAD_MB ?? 10) * 1024 * 1024;
