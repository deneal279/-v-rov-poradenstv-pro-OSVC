import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { docTypeLabels, type DocType } from "@/lib/documents/types";
import { formatCzk } from "@/lib/format";
import { requireSession } from "@/server/auth/session";
import { listProviders } from "@/server/services/providers";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";
import { ProviderForm } from "./provider-form";

export const metadata: Metadata = { title: "Matice poskytovatelů" };

const range = (a: number | null, b: number | null) =>
  a === null && b === null
    ? "—"
    : `${a !== null ? formatCzk(a) : "0 Kč"} – ${b !== null ? formatCzk(b) : "bez limitu"}`;

async function Content({ searchParams }: { searchParams: Promise<{ upravit?: string }> }) {
  const session = await requireSession({ roles: ["admin"], next: "/admin/banky" });
  const [providers, params] = await Promise.all([listProviders(session), searchParams]);
  const editing = providers.find((p) => p.id === params.upravit) ?? null;
  return (
    <div className="flex flex-col gap-6">
      <Alert tone="warning" title="Obsah matice je ukázkový">
        Názvy, limity a požadavky jsou smyšlené – [DOPLNIT s garantem]. Podle matice aplikace u
        případu navrhne poskytovatele; rozhoduje vždy poradce.
      </Alert>
      <Card className="flex flex-col gap-3 p-5">
        <h2 className="font-bold text-foreground">Poskytovatelé ({providers.length})</h2>
        <div
          className="overflow-x-auto"
          tabIndex={0}
          role="region"
          aria-label="Matice poskytovatelů"
        >
          <table className="w-full min-w-[48rem] text-left text-sm">
            <thead className="text-xs text-muted-foreground">
              <tr>
                {[
                  "Poskytovatel",
                  "Částka",
                  "Splatnost",
                  "Historie / skóre",
                  "Požadované dokumenty",
                  "",
                ].map((h) => (
                  <th key={h} scope="col" className="py-2 pr-3 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {providers.map((p) => (
                <tr
                  key={p.id}
                  className="border-t border-border align-top"
                  data-provider-row={p.name}
                >
                  <th scope="row" className="py-2 pr-3 font-semibold text-foreground">
                    {p.name}
                    <span className="block text-xs font-normal text-muted-foreground">
                      {p.kind}
                      {!p.allows_osvc ? " · bez OSVČ" : ""}
                    </span>
                    {!p.active ? <Badge tone="neutral">Neaktivní</Badge> : null}
                  </th>
                  <td className="py-2 pr-3 nums">{range(p.min_amount, p.max_amount)}</td>
                  <td className="py-2 pr-3 nums">
                    {p.max_term_months ? `do ${p.max_term_months} měs.` : "—"}
                  </td>
                  <td className="py-2 pr-3 nums">
                    {p.min_history_months ? `${p.min_history_months} měs.` : "—"} /{" "}
                    {p.min_score ?? "—"}
                  </td>
                  <td className="py-2 pr-3 text-xs">
                    {p.required_docs.map((d) => docTypeLabels[d as DocType] ?? d).join(", ") || "—"}
                  </td>
                  <td className="py-2">
                    <Link
                      href={`/admin/banky?upravit=${p.id}#upravit`}
                      className="font-semibold text-primary underline underline-offset-2"
                    >
                      Upravit<span className="sr-only"> {p.name}</span>
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Card id="upravit" className="flex scroll-mt-24 flex-col gap-3 p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-bold text-foreground">
            {editing ? `Upravit: ${editing.name}` : "Nový poskytovatel"}
          </h2>
          {editing ? (
            <Link
              href="/admin/banky#upravit"
              className="text-sm font-semibold text-primary underline underline-offset-2"
            >
              Přidat nového
            </Link>
          ) : null}
        </div>
        <ProviderForm provider={editing} />
      </Card>
    </div>
  );
}

export default function ProvidersPage({
  searchParams,
}: {
  searchParams: Promise<{ upravit?: string }>;
}) {
  return (
    <div className="container-page flex max-w-5xl flex-col gap-6 py-8 sm:py-12">
      <h1 className="text-3xl font-extrabold tracking-display text-foreground">
        Matice poskytovatelů
      </h1>
      <Suspense
        fallback={
          <LoadingRegion>
            <Skeleton className="h-64 w-full rounded-lg" />
          </LoadingRegion>
        }
      >
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
