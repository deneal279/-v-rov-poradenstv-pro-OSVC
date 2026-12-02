import type { Metadata } from "next";
import { Suspense } from "react";
import { formatDateTime, formatNumber, formatPercent } from "@/lib/format";
import { requireSession } from "@/server/auth/session";
import {
  ALERT_RULE,
  SOURCE_LABELS,
  serviceHealth,
  shouldAlert,
  type ServiceSource,
} from "@/server/telemetry/monitoring";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Provoz a služby" };

async function Content() {
  const session = await requireSession({ roles: ["admin"], next: "/admin/provoz" });
  const rows = await serviceHealth(session);
  const sources = Object.keys(SOURCE_LABELS).filter((s) => s !== "ai") as ServiceSource[];
  return (
    <div className="flex flex-col gap-6">
      <Alert tone="info">
        Upozornění chodí e-mailem (ALERT_EMAIL) a do Sentry, když za {ALERT_RULE.windowMinutes}{" "}
        minut selžou aspoň {ALERT_RULE.minErrors} volání a aspoň polovina všech. Chyby AI se
        počítají z evidence nákladů AI.
      </Alert>
      <Card className="flex flex-col gap-3 p-5">
        <h2 className="font-bold text-foreground">Externí služby za 24 hodin</h2>
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Stav služeb">
          <table className="w-full min-w-[40rem] text-left text-sm nums">
            <thead className="text-xs text-muted-foreground">
              <tr>
                {["Služba", "Stav", "Úspěšná", "Chyby", "Průměrná doba", "Poslední chyba"].map(
                  (h) => (
                    <th key={h} scope="col" className="py-2 pr-3 font-medium">
                      {h}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {sources.map((s) => {
                const r = rows.find((x) => x.source === s);
                const total = (r?.ok ?? 0) + (r?.errors ?? 0);
                const bad = r ? shouldAlert(r.ok, r.errors) : false;
                return (
                  <tr key={s} className="border-t border-border" data-service={s}>
                    <th scope="row" className="py-2 pr-3 font-medium text-foreground">
                      {SOURCE_LABELS[s]}
                    </th>
                    <td className="py-2 pr-3">
                      {total === 0 ? (
                        <Badge tone="neutral">Bez volání</Badge>
                      ) : bad ? (
                        <Badge tone="error">Výpadek</Badge>
                      ) : r!.errors ? (
                        <Badge tone="warning">Občasné chyby</Badge>
                      ) : (
                        <Badge tone="success">V pořádku</Badge>
                      )}
                    </td>
                    <td className="py-2 pr-3">{formatNumber(r?.ok ?? 0)}</td>
                    <td className="py-2 pr-3">
                      {formatNumber(r?.errors ?? 0)}
                      {total ? ` (${formatPercent((r?.errors ?? 0) / total, 0)})` : ""}
                    </td>
                    <td className="py-2 pr-3">
                      {r?.avg_ms ? `${formatNumber(r.avg_ms)} ms` : "—"}
                    </td>
                    <td className="py-2 pr-3 text-xs">
                      {r?.last_error_at
                        ? `${r.last_error} · ${formatDateTime(r.last_error_at)}`
                        : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

export default function OpsPage() {
  return (
    <div className="container-page flex max-w-5xl flex-col gap-6 py-8 sm:py-12">
      <h1 className="text-3xl font-extrabold tracking-display text-foreground">Provoz a služby</h1>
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
