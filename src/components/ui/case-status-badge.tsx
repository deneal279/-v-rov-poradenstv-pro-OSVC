import {
  Ban,
  CheckCheck,
  CircleCheck,
  CircleDashed,
  CircleX,
  ClipboardList,
  FileSearch,
  FileUp,
  Gauge,
  Hourglass,
  Landmark,
  Send,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import { Badge, type BadgeProps } from "./badge";

/** Stavy případu podle docs/user-flows.md (cases.status). */
export const CASE_STATUSES = [
  "koncept",
  "sber_podkladu",
  "vysledek",
  "k_posouzeni",
  "predano",
  "v_kontrole",
  "doplneni",
  "podano",
  "schvaleno",
  "zamitnuto",
  "nacerpano",
  "uzavreno",
] as const;

export type CaseStatus = (typeof CASE_STATUSES)[number];

type StatusMeta = {
  label: string;
  /** Text pro poradce může být stručnější/odbornější – zatím shodný. */
  tone: NonNullable<BadgeProps["tone"]>;
  icon: LucideIcon;
  description: string;
};

export const caseStatusMeta: Record<CaseStatus, StatusMeta> = {
  koncept: {
    label: "Rozpracováno",
    tone: "neutral",
    icon: CircleDashed,
    description: "Firma zatím nezadala IČO.",
  },
  sber_podkladu: {
    label: "Sbíráme podklady",
    tone: "info",
    icon: FileUp,
    description: "Čekáme na nahrání dokumentů.",
  },
  vysledek: {
    label: "Výsledek hotový",
    tone: "primary",
    icon: Gauge,
    description: "Připravenost je spočítaná.",
  },
  k_posouzeni: {
    label: "Posoudí poradce",
    tone: "warning",
    icon: TriangleAlert,
    description: "Možný spotřebitelský účel – rozhodne poradce.",
  },
  predano: {
    label: "Předáno poradci",
    tone: "primary",
    icon: Send,
    description: "Poradce se brzy ozve.",
  },
  v_kontrole: {
    label: "Poradce kontroluje",
    tone: "info",
    icon: FileSearch,
    description: "Poradce prochází podklady.",
  },
  doplneni: {
    label: "Čeká na doplnění",
    tone: "warning",
    icon: ClipboardList,
    description: "Poradce potřebuje další podklad.",
  },
  podano: {
    label: "Podáno v bance",
    tone: "info",
    icon: Landmark,
    description: "Banka žádost posuzuje.",
  },
  schvaleno: {
    label: "Schváleno",
    tone: "success",
    icon: CircleCheck,
    description: "Banka úvěr schválila.",
  },
  zamitnuto: {
    label: "Zamítnuto",
    tone: "error",
    icon: CircleX,
    description: "Banka úvěr nepovolila.",
  },
  nacerpano: {
    label: "Načerpáno",
    tone: "success",
    icon: CheckCheck,
    description: "Peníze jsou na účtu.",
  },
  uzavreno: { label: "Uzavřeno", tone: "neutral", icon: Ban, description: "Případ je ukončený." },
};

export function CaseStatusBadge({ status, className }: { status: CaseStatus; className?: string }) {
  const meta = caseStatusMeta[status] ?? {
    label: "Neznámý stav",
    tone: "neutral" as const,
    icon: Hourglass,
    description: "",
  };
  const Icon = meta.icon;
  return (
    <Badge tone={meta.tone} className={className} title={meta.description}>
      <Icon aria-hidden />
      {meta.label}
    </Badge>
  );
}
