import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Bell, Check, Download, Mail, Phone, UserRound } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { formatDate, formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { requireSession } from "@/server/auth/session";
import { caseOverview } from "@/server/services/case-status";
import {
  markNotificationsRead,
  myNotifications,
  notificationText,
} from "@/server/services/notifications";
import { listPackages } from "@/server/services/package";
import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import {
  CaseStatusBadge,
  caseStatusMeta,
  type CaseStatus,
} from "@/components/ui/case-status-badge";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Stav vašeho úvěru" };

/** Hlavní cesta případu; odbočky (doplnění, zamítnutí) se ukážou, jen když nastanou. */
const MAIN_PATH: CaseStatus[] = [
  "vysledek",
  "predano",
  "v_kontrole",
  "podano",
  "schvaleno",
  "nacerpano",
];
const NEXT_HINT: Partial<Record<CaseStatus, string>> = {
  predano: "Poradce si případ projde a ozve se vám, obvykle do 2 pracovních dnů.",
  v_kontrole: "Poradce kontroluje podklady. Když bude něco chybět, dá vám vědět e-mailem.",
  doplneni: "Doplňte prosím podklady, o které poradce požádal.",
  podano: "Banka žádost posuzuje. Obvykle to trvá 1–3 týdny. [DOPLNIT podle praxe]",
  schvaleno: "Poradce s vámi domluví podpis smlouvy a čerpání.",
  zamitnuto: "Poradce s vámi probere důvody a další možnosti.",
};

async function Content({ searchParams }: { searchParams: Promise<{ predano?: string }> }) {
  const session = await requireSession({ roles: ["firma"], next: "/firma/pripad" });
  const overview = await caseOverview(session);
  if (!overview) redirect("/firma");
  const [packages, notifications, params] = await Promise.all([
    listPackages(session, overview.caseId),
    myNotifications(session, overview.caseId),
    searchParams,
  ]);
  await markNotificationsRead(session, overview.caseId);
  const status = overview.status as CaseStatus;
  const reached = new Map(overview.history.map((h) => [h.to_status, h]));
  const steps: CaseStatus[] = [...MAIN_PATH];
  for (const extra of ["doplneni", "zamitnuto", "uzavreno"] as CaseStatus[])
    if (reached.has(extra))
      steps.splice(steps.indexOf("podano") + (extra === "doplneni" ? -1 : 1), 0, extra);
  const currentIndex = steps.indexOf(status);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <p className="text-sm font-semibold text-muted-foreground">{overview.companyName}</p>
        <h1 className="text-3xl font-extrabold tracking-display text-foreground">
          Stav vašeho úvěru
        </h1>
        <div>
          <CaseStatusBadge status={status} />
        </div>
      </div>
      {params.predano ? (
        <Alert tone="success" title="Předáno poradci">
          Poslali jsme vám potvrzení e-mailem. O každé změně stavu vám dáme vědět.
        </Alert>
      ) : null}
      {NEXT_HINT[status] ? (
        <Card className="flex flex-col gap-1 border-petrol-200 bg-primary-soft p-5">
          <h2 className="font-bold text-foreground">Co bude dál</h2>
          <p className="text-sm text-neutral-800">{NEXT_HINT[status]}</p>
        </Card>
      ) : null}

      <div className="grid gap-6 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section aria-labelledby="osa" className="flex flex-col gap-3">
          <h2 id="osa" className="text-lg font-bold tracking-heading text-foreground">
            Časová osa
          </h2>
          <ol className="relative flex flex-col">
            {steps.map((step, i) => {
              // Vše před aktuálním stavem je hotové (i když případ některý krok v historii přeskočil).
              const done = i < currentIndex;
              const current = step === status;
              const meta = caseStatusMeta[step];
              const at = reached.get(step);
              return (
                <li
                  key={step}
                  className="relative flex gap-3 pb-5 last:pb-0"
                  aria-current={current ? "step" : undefined}
                  data-step={step}
                >
                  {i < steps.length - 1 ? (
                    <span
                      aria-hidden
                      className={cn(
                        "absolute top-7 left-[13px] h-[calc(100%-1.25rem)] w-0.5",
                        done && !current ? "bg-primary" : "bg-neutral-200",
                      )}
                    />
                  ) : null}
                  <span
                    aria-hidden
                    className={cn(
                      "z-10 grid size-7 shrink-0 place-items-center rounded-full border-2 bg-surface",
                      current
                        ? "border-primary bg-primary text-primary-foreground ring-4 ring-petrol-100"
                        : done
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-neutral-300 text-neutral-400",
                    )}
                  >
                    {done && !current ? (
                      <Check className="size-3.5" strokeWidth={3} />
                    ) : (
                      <meta.icon className="size-3.5" />
                    )}
                  </span>
                  <div className="flex flex-col gap-0.5 pt-0.5">
                    <p
                      className={cn(
                        "font-semibold",
                        done || current ? "text-foreground" : "text-muted-foreground",
                      )}
                    >
                      {meta.label}
                      <span className="sr-only">
                        {current ? " – aktuální stav" : done ? " – hotovo" : " – čeká"}
                      </span>
                    </p>
                    <p className="text-sm text-neutral-700">{meta.description}</p>
                    {at ? (
                      <p className="text-xs text-muted-foreground nums">
                        {formatDateTime(at.created_at)}
                      </p>
                    ) : null}
                    {at?.reason && step !== "vysledek" ? (
                      <p className="text-sm text-neutral-800">„{at.reason}“</p>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>

        <div className="flex flex-col gap-4">
          <Card className="flex flex-col gap-3 p-5">
            <h2 className="flex items-center gap-2 font-bold text-foreground">
              <UserRound aria-hidden className="size-5 text-primary" />
              Váš poradce
            </h2>
            {overview.advisor ? (
              <div className="flex flex-col gap-4 text-sm" data-testid="poradce">
                <div className="flex items-center gap-3">
                  <span
                    aria-hidden
                    className="grid size-12 shrink-0 place-items-center rounded-full bg-linear-to-br from-petrol-500 to-petrol-700 text-base font-extrabold text-primary-foreground"
                  >
                    {initials(overview.advisor.full_name ?? overview.advisor.email)}
                  </span>
                  <div className="flex min-w-0 flex-col">
                    <p className="font-semibold text-foreground">
                      {overview.advisor.full_name ?? "Poradce"}
                    </p>
                    <p className="truncate text-muted-foreground">{overview.advisor.email}</p>
                  </div>
                </div>
                <div className={cn("grid gap-2", overview.advisor.phone && "grid-cols-2")}>
                  <a
                    href={`mailto:${overview.advisor.email}`}
                    className={buttonVariants({ variant: "secondary", size: "md" })}
                  >
                    <Mail aria-hidden /> Napsat
                  </a>
                  {overview.advisor.phone ? (
                    <a
                      href={`tel:${overview.advisor.phone.replace(/\s/g, "")}`}
                      className={buttonVariants({ variant: "secondary", size: "md" })}
                    >
                      <Phone aria-hidden /> Zavolat
                    </a>
                  ) : null}
                </div>
              </div>
            ) : status === "vysledek" || status === "sber_podkladu" ? (
              <p className="text-sm text-neutral-700">
                Poradce přidělíme, jakmile mu předáte balíček.
              </p>
            ) : (
              <p className="text-sm text-neutral-700">
                Poradce vám přidělíme během 1 pracovního dne a pošleme vám jeho kontakt.
              </p>
            )}
          </Card>

          <Card className="flex flex-col gap-3 p-5">
            <h2 className="font-bold text-foreground">Balíček pro banku</h2>
            {packages[0] ? (
              <a
                href={`/api/balicek/${packages[0].id}?stahnout=1`}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary underline underline-offset-2"
              >
                <Download aria-hidden className="size-4" />
                Verze {packages[0].version} z {formatDate(packages[0].created_at)}
              </a>
            ) : status === "vysledek" || status === "sber_podkladu" ? (
              <Link
                href="/firma/pruvodce/balicek"
                className="text-sm font-semibold text-primary underline underline-offset-2"
              >
                Připravit balíček
              </Link>
            ) : (
              <p className="text-sm text-neutral-700">
                Podklady už má poradce, balíček pro banku sestaví s vámi.
              </p>
            )}
          </Card>

          <Card className="flex flex-col gap-3 p-5">
            <h2 className="flex items-center gap-2 font-bold text-foreground">
              <Bell aria-hidden className="size-5 text-primary" />
              Upozornění
            </h2>
            {notifications.length ? (
              <ul className="flex flex-col gap-2 text-sm">
                {notifications.slice(0, 5).map((n) => (
                  <li key={n.id} className="flex flex-col">
                    <span className={cn("text-foreground", !n.read_at && "font-semibold")}>
                      {notificationText(n.payload).body}
                    </span>
                    <span className="text-xs text-muted-foreground nums">
                      {formatDateTime(n.created_at)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                Zatím žádná. O každé změně vám napíšeme i e-mailem.
              </p>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

/** „Lucie Králová“ → „LK“ (avatar bez fotky). */
function initials(name: string) {
  const parts = name
    .replace(/@.*/, "")
    .split(/[\s.]+/)
    .filter(Boolean);
  return (parts[0]?.[0] ?? "?").concat(parts[1]?.[0] ?? "").toUpperCase();
}

export default function CasePage({
  searchParams,
}: {
  searchParams: Promise<{ predano?: string }>;
}) {
  return (
    <div className="container-page flex max-w-4xl flex-col gap-6 py-8 sm:py-12">
      <Suspense
        fallback={
          <LoadingRegion label="Načítáme stav…">
            <Skeleton className="h-10 w-1/2" />
            <Skeleton className="h-80 w-full rounded-lg" />
          </LoadingRegion>
        }
      >
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
