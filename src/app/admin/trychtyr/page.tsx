import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { funnelConversions } from "@/lib/funnel";
import { formatNumber, formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";
import { requireSession } from "@/server/auth/session";
import { funnelCounts } from "@/server/telemetry/funnel";
import { Card } from "@/components/ui/card";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Trychtýř konverzí" };
const PERIODS = [7, 30, 90] as const;

async function Content({ searchParams }: { searchParams: Promise<{ dni?: string }> }) {
  const session = await requireSession({ roles: ["admin"], next: "/admin/trychtyr" });
  const { dni } = await searchParams;
  const days = PERIODS.find((p) => String(p) === dni) ?? 30;
  const rows = funnelConversions(await funnelCounts(session, days));
  const max = Math.max(1, ...rows.map((r) => r.count));
  const total = rows[rows.length - 1];
  return (
    <div className="flex flex-col gap-6">
      <nav aria-label="Období" className="flex gap-2">
        {PERIODS.map((p) => (
          <Link
            key={p}
            href={`/admin/trychtyr?dni=${p}`}
            aria-current={p === days ? "page" : undefined}
            className={cn(
              "rounded-md border px-3 py-1.5 text-sm font-semibold",
              p === days
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border-strong bg-surface text-foreground",
            )}
          >
            {p} dní
          </Link>
        ))}
      </nav>
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="text-sm text-muted-foreground">Dokončené kalkulačky</p>
          <p className="text-3xl font-bold text-foreground nums">{formatNumber(rows[0].count)}</p>
        </Card>
        <Card className="p-5">
          <p className="text-sm text-muted-foreground">Předáno poradci</p>
          <p className="text-3xl font-bold text-foreground nums">{formatNumber(total.count)}</p>
        </Card>
        <Card className="p-5">
          <p className="text-sm text-muted-foreground">Celková konverze</p>
          <p className="text-3xl font-bold text-foreground nums">
            {total.fromStart === null ? "—" : formatPercent(total.fromStart, 1)}
          </p>
        </Card>
      </div>
      <Card className="flex flex-col gap-3 p-5">
        <h2 className="font-bold text-foreground">Kroky za posledních {days} dní</h2>
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Trychtýř konverzí">
          <table className="w-full min-w-[40rem] text-left text-sm nums">
            <thead className="text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="py-2 pr-3 font-medium">
                  Krok
                </th>
                <th scope="col" className="w-2/5 py-2 pr-3 font-medium">
                  <span className="sr-only">Graf</span>
                </th>
                <th scope="col" className="py-2 pr-3 text-right font-medium">
                  Počet
                </th>
                <th scope="col" className="py-2 pr-3 text-right font-medium">
                  Z předchozího
                </th>
                <th scope="col" className="py-2 text-right font-medium">
                  Od začátku
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.event} className="border-t border-border" data-step={r.event}>
                  <th scope="row" className="py-2.5 pr-3 font-medium text-foreground">
                    {r.label}
                  </th>
                  <td className="py-2.5 pr-3" aria-hidden>
                    <div
                      className="h-3 rounded-sm bg-primary"
                      style={{ width: `${Math.max(1, (r.count / max) * 100)}%` }}
                    />
                  </td>
                  <td className="py-2.5 pr-3 text-right font-semibold text-foreground">
                    {formatNumber(r.count)}
                  </td>
                  <td className="py-2.5 pr-3 text-right">
                    {r.fromPrevious === null ? "—" : formatPercent(r.fromPrevious, 0)}
                  </td>
                  <td className="py-2.5 text-right">
                    {r.fromStart === null ? "—" : formatPercent(r.fromStart, 1)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-muted-foreground">
          Měření bez cookies a bez osobních údajů: první dva kroky jsou anonymní počty, další
          počítají každý případ jednou. Registrace se do trychtýře dostane i bez kalkulačky, proto
          může být číslo vyšší než u předchozího kroku. Podrobné zdroje návštěv jsou v Plausible.
        </p>
      </Card>
    </div>
  );
}

export default function FunnelPage({ searchParams }: { searchParams: Promise<{ dni?: string }> }) {
  return (
    <div className="container-page flex max-w-5xl flex-col gap-6 py-8 sm:py-12">
      <h1 className="text-3xl font-extrabold tracking-display text-foreground">
        Trychtýř konverzí
      </h1>
      <Suspense
        fallback={
          <LoadingRegion>
            <Skeleton className="h-72 w-full rounded-lg" />
          </LoadingRegion>
        }
      >
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
