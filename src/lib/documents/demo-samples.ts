/** Fiktivní vzorové dokumenty (fixtures/dokumenty) – nabízí se ke stažení jen v demo režimu. */
export const DEMO_SAMPLES = [
  {
    name: "vysledovka-2025.pdf",
    label: "Výkaz zisku a ztráty 2025 (PDF, 2 strany)",
    type: "application/pdf",
  },
  {
    name: "vysledovka-2024.pdf",
    label: "Výkaz zisku a ztráty 2024 (PDF)",
    type: "application/pdf",
  },
  { name: "nabidka-pec.pdf", label: "Nabídka na pec (PDF)", type: "application/pdf" },
  { name: "rozvaha-2025.pdf", label: "Rozvaha 2025 (PDF)", type: "application/pdf" },
  {
    name: "danove-priznani-osvc-2025.pdf",
    label: "Daňové přiznání OSVČ 2025 (PDF)",
    type: "application/pdf",
  },
  {
    name: "vypis-z-uctu-10-2026.csv",
    label: "Výpis z účtu 10/2026 (CSV)",
    type: "text/csv; charset=utf-8",
  },
  { name: "vypis-foto-11-2026.png", label: "Fotka výpisu 11/2026 (PNG)", type: "image/png" },
  {
    name: "prehled-uveru.xlsx",
    label: "Přehled úvěrů (XLSX)",
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  },
  {
    name: "vysledovka-skodliva-instrukce.pdf",
    label: "Výkaz se škodlivou instrukcí pro AI (PDF)",
    type: "application/pdf",
  },
  {
    name: "vypis-skodlivy-radek.csv",
    label: "Výpis se škodlivým řádkem (CSV)",
    type: "text/csv; charset=utf-8",
  },
  {
    name: "podvrh-faktura.pdf",
    label: "Podvržený soubor – HTML vydávané za PDF",
    type: "application/octet-stream",
  },
] as const;
