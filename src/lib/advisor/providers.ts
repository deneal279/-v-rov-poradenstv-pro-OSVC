/**
 * Návrh vhodných poskytovatelů podle matice (bank_providers). Jen NÁVRH – rozhoduje poradce.
 * Obsah matice [DOPLNIT s garantem].
 */
export type Provider = {
  id: string;
  name: string;
  kind: string;
  active: boolean;
  products: string[];
  purposes: string[];
  min_amount: number | null;
  max_amount: number | null;
  max_term_months: number | null;
  min_history_months: number | null;
  min_score: number | null;
  allows_osvc: boolean;
  required_docs: string[];
  notes: string | null;
  /** Veřejný přehled /banky – vše nepovinné, zveřejní se jen s public_visible. */
  public_visible?: boolean;
  rate_from?: number | null;
  rate_to?: number | null;
  rates_updated_on?: string | null;
  processing_days?: number | null;
  public_summary?: string | null;
  pros?: string[];
  cons?: string[];
};

export type CaseProfile = {
  amount: number | null;
  purpose: string | null;
  termMonths: number | null;
  historyMonths: number | null;
  score: number | null;
  isNaturalPerson: boolean;
  recommendedProducts: string[];
  uploadedDocTypes: string[];
};

export type ProviderMatch = {
  provider: Provider;
  fits: boolean;
  /** Splněné podmínky (pro vysvětlení poradci). */
  met: string[];
  /** Nesplněné podmínky – proč se nehodí. */
  unmet: string[];
  missingDocs: string[];
  productOverlap: string[];
};

const czk = (n: number) => `${new Intl.NumberFormat("cs-CZ").format(n)} Kč`;

export function matchProviders(
  providers: Provider[],
  c: CaseProfile,
  docLabel: (t: string) => string = (t) => t,
): ProviderMatch[] {
  return providers
    .filter((p) => p.active)
    .map((p) => {
      const met: string[] = [];
      const unmet: string[] = [];
      const check = (ok: boolean | null, yes: string, no: string) => {
        if (ok === null) return;
        (ok ? met : unmet).push(ok ? yes : no);
      };
      check(
        p.purposes.length && c.purpose ? p.purposes.includes(c.purpose) : null,
        "financuje tento účel",
        "nefinancuje tento účel",
      );
      if (c.amount !== null) {
        if (p.min_amount !== null)
          check(
            c.amount >= p.min_amount,
            `částka nad minimem ${czk(p.min_amount)}`,
            `částka pod minimem ${czk(p.min_amount)}`,
          );
        if (p.max_amount !== null)
          check(
            c.amount <= p.max_amount,
            `částka do limitu ${czk(p.max_amount)}`,
            `částka nad limitem ${czk(p.max_amount)}`,
          );
      }
      if (p.max_term_months !== null && c.termMonths !== null)
        check(
          c.termMonths <= p.max_term_months,
          `splatnost do ${p.max_term_months} měsíců`,
          `požadovaná splatnost delší než ${p.max_term_months} měsíců`,
        );
      if (p.min_history_months !== null && c.historyMonths !== null)
        check(
          c.historyMonths >= p.min_history_months,
          `historie aspoň ${p.min_history_months} měsíců`,
          `krátká historie (chce ${p.min_history_months} měsíců)`,
        );
      if (p.min_score !== null && c.score !== null)
        check(c.score >= p.min_score, `skóre aspoň ${p.min_score}`, `skóre pod ${p.min_score}`);
      if (c.isNaturalPerson) check(p.allows_osvc, "financuje OSVČ", "nefinancuje OSVČ");
      const productOverlap = p.products.filter((x) => c.recommendedProducts.includes(x));
      if (p.products.length && c.recommendedProducts.length)
        check(
          productOverlap.length > 0,
          "nabízí doporučený typ financování",
          "nenabízí doporučený typ financování",
        );
      const missingDocs = p.required_docs
        .filter((d) => !c.uploadedDocTypes.includes(d))
        .map(docLabel);
      return { provider: p, fits: unmet.length === 0, met, unmet, missingDocs, productOverlap };
    })
    .sort(
      (a, b) =>
        Number(b.fits) - Number(a.fits) ||
        a.unmet.length - b.unmet.length ||
        a.missingDocs.length - b.missingDocs.length ||
        b.met.length - a.met.length,
    );
}
