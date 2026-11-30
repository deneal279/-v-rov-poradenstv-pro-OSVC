/** Přehled případů poradce – sloupce, lhůty a filtry. Čisté funkce (testované). */

export const KANBAN_COLUMNS = [
  { id: "novy", label: "Nový", statuses: ["predano", "k_posouzeni"] },
  { id: "kontrola", label: "Kontrola", statuses: ["v_kontrole", "doplneni"] },
  { id: "podano", label: "Podáno v bance", statuses: ["podano"] },
  { id: "rozhodnuto", label: "Schváleno / Zamítnuto", statuses: ["schvaleno", "zamitnuto"] },
  { id: "nacerpano", label: "Načerpáno", statuses: ["nacerpano"] },
] as const;
export type ColumnId = (typeof KANBAN_COLUMNS)[number]["id"];

/** Kolik dní smí případ ve stavu čekat, než ho zvýrazníme. [DOPLNIT s garantem] */
export const SLA_DAYS: Record<string, number> = {
  predano: 2,
  k_posouzeni: 2,
  v_kontrole: 5,
  doplneni: 7,
  podano: 14,
  schvaleno: 14,
};

/** Přechody, které smí udělat poradce (zrcadlo private.case_transitions – rozhoduje databáze). */
export const ADVISOR_TRANSITIONS: Record<
  string,
  Array<{ to: string; label: string; reasonRequired: boolean; tone?: "danger" }>
> = {
  predano: [{ to: "v_kontrole", label: "Začít kontrolu", reasonRequired: false }],
  v_kontrole: [
    { to: "podano", label: "Podáno v bance", reasonRequired: false },
    { to: "doplneni", label: "Vyžádat doplnění", reasonRequired: true },
    { to: "uzavreno", label: "Uzavřít", reasonRequired: true, tone: "danger" },
  ],
  podano: [
    { to: "schvaleno", label: "Schváleno", reasonRequired: false },
    { to: "zamitnuto", label: "Zamítnuto", reasonRequired: true, tone: "danger" },
  ],
  zamitnuto: [
    { to: "podano", label: "Podat znovu (jinde)", reasonRequired: false },
    { to: "uzavreno", label: "Uzavřít", reasonRequired: true, tone: "danger" },
  ],
  schvaleno: [{ to: "nacerpano", label: "Načerpáno", reasonRequired: false }],
  nacerpano: [{ to: "uzavreno", label: "Uzavřít", reasonRequired: false }],
};

export function columnOf(status: string): ColumnId | null {
  return KANBAN_COLUMNS.find((c) => (c.statuses as readonly string[]).includes(status))?.id ?? null;
}

export function daysBetween(fromIso: string, now: Date) {
  return Math.max(0, Math.floor((now.getTime() - new Date(fromIso).getTime()) / 86_400_000));
}

export function overdue(status: string, statusSince: string, now: Date) {
  const limit = SLA_DAYS[status];
  const days = daysBetween(statusSince, now);
  return { days, limit: limit ?? null, overdue: limit !== undefined && days > limit };
}

export type BoardCase = {
  id: string;
  company_name: string;
  ico: string;
  status: string;
  purpose_category: string | null;
  requested_amount: number | null;
  score: number | null;
  status_since: string;
  consumer_flag: boolean;
  open_tasks: number;
  overdue_tasks: number;
  advisor_name: string | null;
};

export type BoardFilter = {
  q?: string;
  column?: ColumnId | "vse" | "uzavreno";
  overdueOnly?: boolean;
  purpose?: string;
};

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function filterCases(cases: BoardCase[], f: BoardFilter, now: Date) {
  const q = f.q ? norm(f.q.trim()) : "";
  return cases.filter((c) => {
    if (q && !norm(c.company_name).includes(q) && !c.ico.includes(q.replace(/\s/g, "")))
      return false;
    if (
      f.column === "uzavreno"
        ? c.status !== "uzavreno"
        : f.column && f.column !== "vse"
          ? columnOf(c.status) !== f.column
          : c.status === "uzavreno"
    )
      return false;
    if (f.overdueOnly && !overdue(c.status, c.status_since, now).overdue && c.overdue_tasks === 0)
      return false;
    if (f.purpose && c.purpose_category !== f.purpose) return false;
    return true;
  });
}

/** Nejdřív případy po lhůtě a s příznakem, pak nejdéle čekající. */
export function sortForAttention(cases: BoardCase[], now: Date) {
  const weight = (c: BoardCase) =>
    (c.consumer_flag ? 2 : 0) +
    (overdue(c.status, c.status_since, now).overdue || c.overdue_tasks ? 1 : 0);
  return [...cases].sort(
    (a, b) =>
      weight(b) - weight(a) ||
      new Date(a.status_since).getTime() - new Date(b.status_since).getTime(),
  );
}
