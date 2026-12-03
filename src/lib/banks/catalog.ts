import { purposeLabels, type LoanPurpose } from "@/lib/scoring/config";

/** Veřejný řádek přehledu poskytovatelů – jen sloupce, které smí vidět kdokoli. */
export type PublicProvider = {
  id: string;
  name: string;
  kind: "banka" | "leasing" | "faktoring" | "nebankovni";
  products: string[];
  purposes: string[];
  minAmount: number | null;
  maxAmount: number | null;
  maxTermMonths: number | null;
  minHistoryMonths: number | null;
  allowsOsvc: boolean;
  /** Orientační rozpětí sazeb % p. a. – NENÍ nabídka. */
  rateFrom: number | null;
  rateTo: number | null;
  ratesUpdatedOn: string | null;
  processingDays: number | null;
  summary: string | null;
  pros: string[];
  cons: string[];
};

export const PRODUCT_LABELS: Record<string, string> = {
  investicni_uver: "Investiční úvěr",
  provozni_uver: "Provozní úvěr",
  kontokorent: "Kontokorent",
  leasing: "Leasing",
  faktoring: "Faktoring",
  zaruka_nrb: "Úvěr se zárukou NRB",
};

export const KIND_LABELS: Record<PublicProvider["kind"], string> = {
  banka: "Banka",
  leasing: "Leasingová společnost",
  faktoring: "Faktoringová společnost",
  nebankovni: "Nebankovní poskytovatel",
};

export const productLabel = (code: string) => PRODUCT_LABELS[code] ?? code;
export const purposeLabel = (code: string) =>
  purposeLabels[code as LoanPurpose]?.replace(/ \(.*\)$/, "") ?? code;

export type CatalogProfile = {
  purpose: LoanPurpose | null;
  /** Částka, kterou firma chce nebo kterou jí odhad dovolí. */
  amount: number | null;
  termMonths: number | null;
  historyMonths: number | null;
  isOsvc: boolean | null;
};

export type CatalogMatch = {
  provider: PublicProvider;
  /** „vhodny“ = splňuje vše, co víme; „mozna“ = něco nevíme; „spis_ne“ = něco nesplňuje. */
  fit: "vhodny" | "mozna" | "spis_ne";
  met: string[];
  unmet: string[];
  unknown: string[];
};

const czk = (n: number) => `${new Intl.NumberFormat("cs-CZ").format(n)} Kč`;

/**
 * Orientační párování firmy s veřejným přehledem. Deterministické, běží i v prohlížeči
 * (kalkulačka čísla nikam neposílá). Jen NÁVRH – rozhoduje poskytovatel a poradce.
 */
export function matchCatalog(providers: PublicProvider[], profile: CatalogProfile): CatalogMatch[] {
  return providers
    .map((provider) => {
      const met: string[] = [];
      const unmet: string[] = [];
      const unknown: string[] = [];
      const check = (known: boolean, ok: boolean, yes: string, no: string, missing: string) => {
        if (!known) unknown.push(missing);
        else (ok ? met : unmet).push(ok ? yes : no);
      };
      if (provider.purposes.length && profile.purpose)
        check(
          true,
          provider.purposes.includes(profile.purpose),
          "financuje tento účel",
          "tento účel nefinancuje",
          "",
        );
      if (profile.amount !== null) {
        if (provider.minAmount !== null && profile.amount < provider.minAmount)
          unmet.push(`půjčuje až od ${czk(provider.minAmount)}`);
        else if (provider.maxAmount !== null && profile.amount > provider.maxAmount)
          unmet.push(`půjčuje nejvýš ${czk(provider.maxAmount)}`);
        else met.push("částka odpovídá jeho rozsahu");
      }
      if (provider.maxTermMonths !== null && profile.termMonths !== null)
        check(
          true,
          profile.termMonths <= provider.maxTermMonths,
          "splatnost odpovídá",
          `splatnost nejvýš ${provider.maxTermMonths} měsíců`,
          "",
        );
      if (provider.minHistoryMonths !== null && provider.minHistoryMonths > 0)
        check(
          profile.historyMonths !== null,
          (profile.historyMonths ?? 0) >= provider.minHistoryMonths,
          "délka podnikání stačí",
          `chce aspoň ${provider.minHistoryMonths} měsíců podnikání`,
          `chce aspoň ${provider.minHistoryMonths} měsíců podnikání`,
        );
      if (!provider.allowsOsvc)
        check(
          profile.isOsvc !== null,
          profile.isOsvc === false,
          "financuje firmy",
          "nefinancuje OSVČ",
          "nefinancuje OSVČ",
        );
      const fit: CatalogMatch["fit"] = unmet.length
        ? "spis_ne"
        : unknown.length
          ? "mozna"
          : "vhodny";
      return { provider, fit, met, unmet, unknown: unknown.filter(Boolean) };
    })
    .sort(
      (a, b) =>
        rank(a.fit) - rank(b.fit) ||
        (a.provider.rateFrom ?? 99) - (b.provider.rateFrom ?? 99) ||
        a.provider.name.localeCompare(b.provider.name, "cs"),
    );
}

const rank = (fit: CatalogMatch["fit"]) => (fit === "vhodny" ? 0 : fit === "mozna" ? 1 : 2);

const rateFmt = new Intl.NumberFormat("cs-CZ", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 2,
});

/** 6.4, 8.9 → „6,4–8,9 % p. a.“; jen jedna hodnota → „od 6,4 % p. a.“ */
export function formatRateRange(from: number | null, to: number | null): string | null {
  if (from === null && to === null) return null;
  if (from !== null && to !== null && from !== to)
    return `${rateFmt.format(from)}–${rateFmt.format(to)} % p. a.`;
  if (from !== null) return `${to === from ? "" : "od "}${rateFmt.format(from)} % p. a.`;
  return `do ${rateFmt.format(to!)} % p. a.`;
}

export type CatalogSort = "shoda" | "sazba" | "rychlost";

/** Seřazení výsledků podle volby uživatele; „shoda“ zachová pořadí z matchCatalog. */
export function sortMatches(matches: CatalogMatch[], sort: CatalogSort): CatalogMatch[] {
  if (sort === "shoda") return matches;
  const key = (m: CatalogMatch) =>
    sort === "sazba" ? (m.provider.rateFrom ?? 99) : (m.provider.processingDays ?? 999);
  return [...matches].sort(
    (a, b) => key(a) - key(b) || a.provider.name.localeCompare(b.provider.name, "cs"),
  );
}
