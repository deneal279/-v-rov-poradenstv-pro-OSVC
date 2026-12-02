import type { Metadata } from "next";
import { Suspense } from "react";
import {
  analysisConfigSchema,
  analyze,
  DEFAULT_ANALYSIS_CONFIG,
  type AnalysisConfig,
} from "@/lib/analysis";
import { healthy, indebted, insolvent, seasonal, startupOsvc } from "@/lib/analysis/fixtures";
import { formatCzk, formatDateTime } from "@/lib/format";
import { requireSession } from "@/server/auth/session";
import { listRules, type RulesRow } from "@/server/services/rules";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";
import { publishAction } from "./actions";
import { DraftForm } from "./draft-form";

export const metadata: Metadata = { title: "Pravidla výpočtu" };

const SAMPLE_FIRMS = [
  ["Zdravá s.r.o.", healthy],
  ["Zadlužená s.r.o.", indebted],
  ["Začínající OSVČ", startupOsvc],
  ["Sezónní firma", seasonal],
  ["Firma v insolvenci", insolvent],
] as const;

const statusMeta = {
  publikovano: { label: "Platí", tone: "success" as const },
  koncept: { label: "Koncept", tone: "warning" as const },
  archiv: { label: "Archiv", tone: "neutral" as const },
};

function Preview({ rows }: { rows: RulesRow[] }) {
  const configs = rows
    .filter((r) => r.status !== "archiv")
    .map((r) => ({ r, cfg: analysisConfigSchema.safeParse(r.config) }))
    .filter(
      (x): x is { r: RulesRow; cfg: { success: true; data: AnalysisConfig } } => x.cfg.success,
    )
    .slice(0, 3);
  return (
    <div
      className="overflow-x-auto"
      tabIndex={0}
      role="region"
      aria-label="Dopad pravidel na vzorové firmy"
    >
      <table className="w-full min-w-[32rem] text-left text-sm nums">
        <thead className="text-xs text-muted-foreground">
          <tr>
            <th scope="col" className="py-2 pr-3 font-medium">
              Vzorová firma (smyšlená)
            </th>
            {configs.map(({ r }) => (
              <th key={r.id} scope="col" className="py-2 pr-3 font-medium">
                Verze {r.version} ({statusMeta[r.status].label.toLowerCase()})
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {SAMPLE_FIRMS.map(([name, firm]) => (
            <tr key={name} className="border-t border-border">
              <th scope="row" className="py-2 pr-3 font-medium text-foreground">
                {name}
              </th>
              {configs.map(({ r, cfg }) => {
                const result = analyze(firm, cfg.data);
                const h = result.capacity.headline;
                return (
                  <td key={r.id} className="py-2 pr-3">
                    <span className="font-semibold">{result.score}</span> ·{" "}
                    {h ? `${formatCzk(h.low)} – ${formatCzk(h.high)}` : "bez odhadu"}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

async function Content() {
  const session = await requireSession({ roles: ["admin"], next: "/admin/pravidla" });
  const rows = await listRules(session);
  const latest = rows[0];
  const initial = JSON.stringify(latest?.config ?? DEFAULT_ANALYSIS_CONFIG, null, 2);
  return (
    <div className="flex flex-col gap-6">
      <Alert tone="warning" title="Výchozí hodnoty jsou návrh">
        Prahy, váhy a doporučení jsou zatím odhad pro vývoj – [DOPLNIT s garantem]. Každá změna se
        ukládá jako nová verze; uložené výsledky firem zůstávají spočítané podle verze, se kterou
        vznikly.
      </Alert>
      <Card className="flex flex-col gap-3 p-5">
        <h2 className="font-bold text-foreground">Dopad na vzorové firmy</h2>
        <p className="text-sm text-muted-foreground">
          Skóre a orientační rozpětí pro platnou verzi a koncepty – zkontrolujte před publikací.
        </p>
        <Preview rows={rows} />
      </Card>
      <Card className="flex flex-col gap-3 p-5">
        <h2 className="font-bold text-foreground">Verze</h2>
        <ul className="flex flex-col divide-y divide-border">
          {rows.map((r) => (
            <li
              key={r.id}
              className="flex flex-wrap items-center gap-3 py-3"
              data-rules-version={r.version}
            >
              <span className="font-semibold text-foreground nums">Verze {r.version}</span>
              <Badge tone={statusMeta[r.status].tone}>{statusMeta[r.status].label}</Badge>
              <span className="text-sm text-muted-foreground nums">
                {formatDateTime(r.published_at ?? r.created_at)}
              </span>
              {r.note ? <span className="text-sm text-neutral-700">{r.note}</span> : null}
              {r.status === "koncept" ? (
                <form action={publishAction} className="ml-auto">
                  <input type="hidden" name="id" value={r.id} />
                  <Button type="submit" size="sm">
                    Publikovat verzi {r.version}
                  </Button>
                </form>
              ) : null}
            </li>
          ))}
        </ul>
      </Card>
      <Card className="flex flex-col gap-3 p-5">
        <h2 className="font-bold text-foreground">Upravit pravidla</h2>
        <DraftForm initialJson={initial} />
      </Card>
    </div>
  );
}

export default function RulesPage() {
  return (
    <div className="container-page flex max-w-4xl flex-col gap-6 py-8 sm:py-12">
      <h1 className="text-3xl font-extrabold tracking-display text-foreground">Pravidla výpočtu</h1>
      <Suspense
        fallback={
          <LoadingRegion>
            <Skeleton className="h-64 w-full rounded-lg" />
          </LoadingRegion>
        }
      >
        <Content />
      </Suspense>
    </div>
  );
}
