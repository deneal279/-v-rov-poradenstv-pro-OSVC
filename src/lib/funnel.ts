/** Kroky trychtýře (cookieless) – pořadí = pořadí v dashboardu. */
export const FUNNEL_STEPS = [
  { event: "calculator_completed", label: "Dokončil kalkulačku", anonymous: true },
  { event: "signup", label: "Registrace", anonymous: true },
  { event: "ico_entered", label: "Zadal IČO", anonymous: false },
  { event: "documents_uploaded", label: "Nahrál dokumenty", anonymous: false },
  { event: "analysis_viewed", label: "Viděl výsledek", anonymous: false },
  { event: "package_generated", label: "Vytvořil balíček", anonymous: false },
  { event: "handed_to_advisor", label: "Předal poradci", anonymous: false },
] as const;
export type FunnelEvent = (typeof FUNNEL_STEPS)[number]["event"];

export type FunnelRow = {
  event: FunnelEvent;
  label: string;
  count: number;
  fromPrevious: number | null;
  fromStart: number | null;
};

/** Konverze krok po kroku a od začátku (čistá funkce). */
export function funnelConversions(counts: Partial<Record<FunnelEvent, number>>): FunnelRow[] {
  const first = counts[FUNNEL_STEPS[0].event] ?? 0;
  return FUNNEL_STEPS.map((s, i) => {
    const count = counts[s.event] ?? 0;
    const prev = i ? (counts[FUNNEL_STEPS[i - 1].event] ?? 0) : null;
    return {
      event: s.event,
      label: s.label,
      count,
      fromPrevious: prev === null ? null : prev > 0 ? count / prev : null,
      fromStart: i === 0 ? null : first > 0 ? count / first : null,
    };
  });
}
