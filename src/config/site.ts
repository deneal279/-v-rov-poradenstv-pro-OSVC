/**
 * Základní údaje o webu a provozovateli.
 * Vše označené [DOPLNIT] musí doplnit provozovatel / právník před spuštěním.
 */
export const site = {
  /** [DOPLNIT] finální název ({{NAZEV}} v CLAUDE.md) – zatím pracovní. */
  name: "Úvěrová připravenost",
  shortName: "Připravenost",
  /** [DOPLNIT] produkční doména. */
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.example.cz").replace(/\/$/, ""),
  locale: "cs_CZ",
  description:
    "Zjistěte zdarma a bez registrace, kolik vám banka může půjčit, jaké podklady bude chtít a co vám chybí. Pro malé firmy a OSVČ.",
  organization: {
    /** [DOPLNIT] obchodní firma provozovatele */
    legalName: "[DOPLNIT obchodní firma]",
    /** [DOPLNIT] IČO provozovatele */
    ico: "[DOPLNIT]",
    /** [DOPLNIT] sídlo */
    address: "[DOPLNIT sídlo]",
    /** [DOPLNIT] kontaktní e-mail */
    email: "[DOPLNIT]@example.cz",
    /** [DOPLNIT] finanční skupina, jejímž je poradce vázaným zástupcem */
    financialGroup: "[DOPLNIT finanční skupina]",
  },
  /**
   * Právní stránky jsou zatím šablony → noindex a mimo sitemapu.
   * Po doplnění textů právníkem přepněte na false.
   */
  legalDraft: true,
} as const;

export const routes = {
  home: "/",
  calculator: "/kalkulacka-uveru",
  banks: "/banky",
  articles: "/clanky",
  signup: "/registrace",
  about: "/kdo-jsme",
  privacy: "/ochrana-osobnich-udaju",
  terms: "/podminky-pouziti",
  cookies: "/cookies",
} as const;
