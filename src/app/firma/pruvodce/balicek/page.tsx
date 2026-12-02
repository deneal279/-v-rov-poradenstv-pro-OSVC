import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  CircleCheck,
  CircleDashed,
  Download,
  ExternalLink,
  FileText,
  PencilLine,
} from "lucide-react";
import { formatDateTime, formatDecimal } from "@/lib/format";
import { cn } from "@/lib/utils";
import { requireSession } from "@/server/auth/session";
import { currentConsentVersions } from "@/server/services/consents";
import { listPackages, packageChecklist, packageContext } from "@/server/services/package";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";
import { Stepper } from "@/components/ui/stepper";
import { WIZARD_STEPS } from "../../_steps";
import { HandoverForm } from "./handover-form";

export const metadata: Metadata = { title: "Krok 5: Balíček pro banku" };

const size = (b: number) =>
  b < 1024 * 1024
    ? `${Math.max(1, Math.round(b / 1024))} kB`
    : `${formatDecimal(b / 1024 / 1024, 1)} MB`;

async function Content({ searchParams }: { searchParams: Promise<{ nova?: string }> }) {
  const session = await requireSession({ roles: ["firma"], next: "/firma/pruvodce/balicek" });
  const ctx = await packageContext(session);
  if (!ctx) redirect("/firma/pruvodce/vysledek");
  const [items, packages, consents, params] = await Promise.all([
    packageChecklist(session, ctx),
    listPackages(session, ctx.kase.id),
    currentConsentVersions(),
    searchParams,
  ]);
  const latest = packages[0];
  const handedOver = ctx.kase.status !== "vysledek";
  const missing = items.filter((i) => !i.done);
  const consent = consents.predani_poradci;

  const checklist = (
    <Card className="flex flex-col gap-3 p-5">
      <h2 className="font-bold text-foreground">
        {latest ? "Co je hotovo a co ještě chybí" : "Co balíček potřebuje"}
      </h2>
      <ul className="flex flex-col divide-y divide-border">
        {items.map((i) => (
          <li key={i.key} className="flex items-start gap-3 py-3" data-check={i.key}>
            {i.done ? (
              <CircleCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-success-700" />
            ) : (
              <CircleDashed aria-hidden className="mt-0.5 size-5 shrink-0 text-neutral-500" />
            )}
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <p className="font-semibold text-foreground">
                {i.label}
                <span className="sr-only">{i.done ? " – hotovo" : " – chybí"}</span>
              </p>
              <p className="text-sm text-neutral-700">{i.detail}</p>
            </div>
            {!i.done && i.href && !handedOver ? (
              <Link
                href={i.href}
                className={cn(buttonVariants({ size: "sm", variant: "secondary" }), "shrink-0")}
              >
                {i.key === "texty" ? "Upravit" : i.key === "esg" ? "Vyplnit" : "Doplnit"}
              </Link>
            ) : null}
          </li>
        ))}
      </ul>
    </Card>
  );

  if (!latest)
    return (
      <div className="flex flex-col gap-6">
        <h1 className="text-3xl font-extrabold tracking-display text-foreground">
          Připravte balíček pro banku
        </h1>
        <p className="text-muted-foreground">
          Z potvrzených čísel a dokumentů složíme jeden profesionální PDF soubor: titulní strana,
          shrnutí firmy, účel, plán splácení, ukazatele, ESG a přílohy. Nejdřív zkontrolujte dva
          krátké texty.
        </p>
        {checklist}
        <Link href="/firma/pruvodce/balicek/texty" className={buttonVariants({ size: "lg" })}>
          Zkontrolovat texty a vytvořit balíček
        </Link>
      </div>
    );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-extrabold tracking-display text-foreground">
          {handedOver ? "Balíček je u poradce" : "Váš balíček je připraven"}
        </h1>
        <p className="text-muted-foreground">
          {handedOver
            ? "Poradce s ním teď pracuje. Stav sledujte na stránce případu."
            : "Podívejte se na něj. Až budete spokojení, předejte ho poradci – ten pro vás získá nabídky od bank."}
        </p>
      </div>
      {params.nova ? <Alert tone="success">Vytvořili jsme verzi {latest.version}.</Alert> : null}

      <Card className="flex flex-col gap-4 overflow-hidden p-0 lg:flex-row">
        <iframe
          title={`Náhled balíčku, verze ${latest.version}`}
          src={`/api/balicek/${latest.id}`}
          className="hidden h-[34rem] w-full border-0 bg-neutral-100 lg:block lg:w-3/5"
        />
        <div className="flex flex-col gap-3 p-5 lg:w-2/5">
          <div className="flex items-center gap-2">
            <FileText aria-hidden className="size-5 text-primary" />
            <p className="font-bold text-foreground">Balíček pro banku</p>
            <Badge tone="primary">Verze {latest.version}</Badge>
          </div>
          <p className="text-sm text-neutral-700 nums">
            {latest.page_count} stran · {size(latest.size_bytes)} ·{" "}
            {formatDateTime(latest.created_at)}
          </p>
          <p className="text-sm text-neutral-700">
            Obsahuje {latest.contents.attachments?.length ?? 0} příloh.
          </p>
          <div className="flex flex-col gap-2">
            <a
              href={`/api/balicek/${latest.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: "secondary" })}
            >
              <ExternalLink aria-hidden />
              Otevřít náhled
              <span className="sr-only">(v novém okně)</span>
            </a>
            <a
              href={`/api/balicek/${latest.id}?stahnout=1`}
              className={buttonVariants({ variant: "secondary" })}
            >
              <Download aria-hidden />
              Stáhnout PDF
            </a>
            {!handedOver ? (
              <Link
                href="/firma/pruvodce/balicek/texty"
                className={buttonVariants({ variant: "ghost" })}
              >
                <PencilLine aria-hidden />
                Upravit a vytvořit novou verzi
              </Link>
            ) : null}
          </div>
        </div>
      </Card>

      {checklist}
      {missing.some((m) => m.required) ? (
        <Alert tone="warning">Než balíček předáte, doplňte prosím povinné části výše.</Alert>
      ) : null}

      {handedOver ? (
        <Link href="/firma/pripad" className={buttonVariants({ size: "lg" })}>
          Sledovat stav případu
        </Link>
      ) : consent ? (
        <section aria-labelledby="predani" className="flex flex-col gap-3">
          <h2 id="predani" className="text-lg font-bold tracking-heading text-foreground">
            Předat poradci
          </h2>
          <HandoverForm
            consentTitle={consent.title}
            consentBody={consent.body_md}
            consentVersion={consent.version}
          />
        </section>
      ) : null}

      {packages.length > 1 ? (
        <section aria-labelledby="verze" className="flex flex-col gap-2">
          <h2 id="verze" className="font-bold text-foreground">
            Předchozí verze
          </h2>
          <ul className="flex flex-col divide-y divide-border rounded-lg border border-border bg-surface">
            {packages.slice(1).map((p) => (
              <li
                key={p.id}
                className="flex items-center justify-between gap-3 p-3 text-sm"
                data-package-version={p.version}
              >
                <span className="nums">
                  Verze {p.version} · {formatDateTime(p.created_at)} · {p.page_count} stran
                </span>
                <a
                  href={`/api/balicek/${p.id}?stahnout=1`}
                  className="font-semibold text-primary underline underline-offset-2"
                >
                  Stáhnout<span className="sr-only"> verzi {p.version}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

export default function PackagePage({
  searchParams,
}: {
  searchParams: Promise<{ nova?: string }>;
}) {
  return (
    <div className="container-page flex max-w-4xl flex-col gap-8 py-8 sm:py-12">
      <Stepper steps={WIZARD_STEPS} current={5} nextHint="Dál: předání poradci" />
      <Suspense
        fallback={
          <LoadingRegion label="Načítáme balíček…">
            <Skeleton className="h-10 w-2/3" />
            <Skeleton className="h-72 w-full rounded-xl" />
          </LoadingRegion>
        }
      >
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
