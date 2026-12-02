import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  CircleCheck,
  FileSearch,
  Lightbulb,
  MessagesSquare,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import {
  METRIC_INFO,
  metricDisplay,
  termLabel,
  type AnalysisResult,
  type CriterionResult,
} from "@/lib/analysis";
import { formatCzk, formatDate, formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";
import { requireSession } from "@/server/auth/session";
import { ensureExplanation, firmReadiness, type StoredAnalysis } from "@/server/services/analysis";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { ProgressRing } from "@/components/ui/progress-ring";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";
import { Stepper } from "@/components/ui/stepper";
import { WIZARD_STEPS } from "../../_steps";

export const metadata: Metadata = { title: "Krok 4: Výsledek" };

const CRITERION_METRIC: Record<string, string> = {
  dscr: "dscrWithRequest",
  debt_to_ebitda: "debtToEbitda",
  equity_ratio: "equityRatio",
  revenue_trend: "revenueTrend",
  ebitda_margin: "ebitdaMargin",
  liquidity: "liquidityMonths",
  history: "historyMonths",
  completeness: "dataCompleteness",
};
const criterionValue = (c: CriterionResult, v: number | null) =>
  metricDisplay(CRITERION_METRIC[c.key] ?? c.key, v);

function Range({ r }: { r: AnalysisResult }) {
  const h = r.capacity.headline;
  if (!h)
    return (
      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium text-muted-foreground">Orientační výše úvěru</p>
        <p className="text-lg font-bold text-foreground">Zatím neodhadujeme</p>
        {r.capacity.blockedReason ? (
          <p className="text-sm text-neutral-700">{r.capacity.blockedReason}</p>
        ) : null}
      </div>
    );
  const req = r.capacity.requested;
  return (
    <div className="flex flex-col gap-1.5">
      <p className="flex items-center gap-1 text-sm font-medium text-muted-foreground">
        Orientační výše úvěru
        <InfoTooltip term="Orientační výše úvěru">
          Spodní hranice počítá s přísnějším krytím splátek a vyšší sazbou, horní s běžnými
          předpoklady. Splatnost podle účelu: {termLabel(h.termMonths)}.
        </InfoTooltip>
      </p>
      <p
        className="text-2xl font-bold tracking-heading text-foreground nums sm:text-3xl"
        data-testid="rozpeti"
      >
        {h.low === h.high
          ? `až ${formatCzk(h.high)}`
          : `${formatCzk(h.low)} – ${formatCzk(h.high)}`}
      </p>
      <p className="text-sm text-neutral-700 nums">
        na {termLabel(h.termMonths)} · splátka u horní hranice asi {formatCzk(h.monthlyAtHigh)}{" "}
        měsíčně
      </p>
      {req ? (
        <p
          className={cn(
            "flex items-start gap-1.5 text-sm font-medium",
            req.position === "nad" ? "text-warning-700" : "text-success-700",
          )}
        >
          {req.position === "nad" ? (
            <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          ) : (
            <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0" />
          )}
          <span className="nums">
            Požadujete {formatCzk(req.amount)} –{" "}
            {req.position === "nad" ? "to je nad odhadem" : "to je v rámci odhadu"}.
          </span>
        </p>
      ) : null}
    </div>
  );
}

async function Explanation({ analysis, caseId }: { analysis: StoredAnalysis; caseId: string }) {
  const { sentences, source } = await ensureExplanation(analysis, caseId);
  return (
    <>
      <div
        className="flex flex-col gap-2 text-[0.9375rem] leading-7 text-neutral-800"
        data-testid="vysvetleni"
      >
        <p>{sentences.join(" ")}</p>
      </div>
      <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
        <Sparkles aria-hidden className="mt-0.5 size-3.5 shrink-0" />
        {source === "ai"
          ? "Text napsala AI jen z vypočtených čísel a zkontrolovali jsme, že žádné číslo nezměnila. Čísla počítá aplikace podle pevných pravidel."
          : "Text je sestavený automaticky z vypočtených čísel. Čísla počítá aplikace podle pevných pravidel."}
      </p>
    </>
  );
}

const impactBadge = (kind: string, impact: number) =>
  kind === "knockout" ? (
    <Badge tone="error">Zásadní</Badge>
  ) : kind === "missing" ? (
    <Badge tone="info">Chybí podklady</Badge>
  ) : impact > 0 ? (
    <Badge tone="primary" className="nums">
      až +{impact} bodů
    </Badge>
  ) : (
    <Badge tone="warning">Důležité</Badge>
  );

async function Content() {
  const session = await requireSession({ roles: ["firma"], next: "/firma/pruvodce/vysledek" });
  const readiness = await firmReadiness(session);
  if (readiness.state === "no_case") redirect("/firma");
  if (readiness.state === "consumer") redirect("/firma/pruvodce/posouzeni");
  if (readiness.state === "not_ready")
    return (
      <EmptyState
        icon={FileSearch}
        title={
          readiness.processing
            ? "Ještě čteme dokumenty"
            : readiness.pending
              ? "Nejdřív zkontrolujte hodnoty"
              : "Zatím nemáme potvrzená čísla"
        }
        description={
          readiness.pending
            ? `U ${readiness.pending} ${readiness.pending === 1 ? "dokumentu" : "dokumentů"} čekají hodnoty na vaše potvrzení. Bez něj je do výpočtu nepoužijeme.`
            : "Nahrajte dokumenty a potvrďte přečtená čísla. Pak spočítáme připravenost."
        }
        action={
          <Link href="/firma/pruvodce/dokumenty" className={buttonVariants()}>
            Přejít na dokumenty
          </Link>
        }
      />
    );

  const { analysis, caseId } = readiness;
  const r = analysis.result;
  const insolvent = r.knockouts.some((k) => k.key === "insolvence");
  const topImprovements = r.improvements.slice(0, 3);

  return (
    <div className="flex flex-col gap-8">
      {/* 1. Hlavní výsledek */}
      <Card className="flex flex-col items-center gap-6 p-6 sm:flex-row sm:items-center sm:gap-8 sm:p-8">
        <ProgressRing value={r.score} caption={r.band.label} size={160} className="shrink-0" />
        <div className="flex flex-col gap-4 text-center sm:text-left">
          <h1 className="text-2xl leading-tight font-extrabold tracking-display text-balance text-foreground sm:text-3xl">
            {r.headline}
          </h1>
          <Range r={r} />
        </div>
      </Card>

      <Alert tone="warning" title="Je to odhad, ne nabídka úvěru">
        Počítáme z čísel, která jste potvrdili, podle obecných pravidel. Banka posuzuje i další věci
        a může rozhodnout jinak. Neslibujeme schválení, výši úvěru ani úrokovou sazbu – konečné
        slovo má poradce a banka.
      </Alert>
      {r.lowData ? (
        <Alert tone="info" title="Odhad je zatím hrubý">
          Máme málo potvrzených údajů. Doplňte dokumenty ze seznamu a výsledek se zpřesní.
        </Alert>
      ) : null}

      {/* 2. Tři karty */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="flex flex-col gap-3 p-5">
          <h2 className="flex items-center gap-2 font-bold text-foreground">
            <CircleCheck aria-hidden className="size-5 text-success-700" />
            Co je dobře
          </h2>
          {r.strengths.length ? (
            <ul className="flex flex-col gap-2 text-sm text-neutral-800">
              {r.strengths.slice(0, 4).map((s) => (
                <li key={s.key}>{s.text}</li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">
              Zatím nic výrazného – podívejte se, co zlepšit.
            </p>
          )}
        </Card>
        <Card className="flex flex-col gap-3 p-5">
          <h2 className="flex items-center gap-2 font-bold text-foreground">
            <TriangleAlert aria-hidden className="size-5 text-warning-700" />
            Co chybí
          </h2>
          {topImprovements.length ? (
            <ul className="flex flex-col gap-2 text-sm text-neutral-800">
              {topImprovements.map((i) => (
                <li key={i.key}>
                  <span className="font-semibold">{i.title}:</span> {i.action}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Nic zásadního nechybí.</p>
          )}
          {r.improvements.length > 3 ? (
            <a
              href="#co-zlepsit"
              className="mt-auto text-sm font-semibold text-primary underline underline-offset-2"
            >
              Všech {r.improvements.length} doporučení
            </a>
          ) : null}
        </Card>
        <Card className="flex flex-col gap-3 p-5">
          <h2 className="flex items-center gap-2 font-bold text-foreground">
            <Lightbulb aria-hidden className="size-5 text-primary" />
            Co doporučujeme
          </h2>
          {r.products.length ? (
            <>
              {!r.capacity.headline ? (
                <p className="text-sm text-muted-foreground">Až se čísla zlepší, hodí se:</p>
              ) : null}
              <ul className="flex flex-col gap-3 text-sm" data-testid="produkty">
                {r.products.map((p) => (
                  <li key={p.code} className="flex flex-col gap-0.5">
                    <span className="font-semibold text-foreground">{p.label}</span>
                    <span className="text-neutral-700">{p.reason}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-sm text-neutral-800">
              Vhodné řešení s vámi individuálně probere poradce.
            </p>
          )}
        </Card>
      </div>

      {/* 3. Shrnutí slovy */}
      <section aria-labelledby="shrnuti" className="flex flex-col gap-3">
        <h2 id="shrnuti" className="text-lg font-bold tracking-heading text-foreground">
          Shrnutí
        </h2>
        <Suspense
          fallback={
            <LoadingRegion label="Píšeme shrnutí…">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-11/12" />
              <Skeleton className="h-4 w-4/5" />
            </LoadingRegion>
          }
        >
          <Explanation analysis={analysis} caseId={caseId} />
        </Suspense>
      </section>

      {/* 4. Co zlepšit */}
      <section
        id="co-zlepsit"
        aria-labelledby="co-zlepsit-h"
        className="flex scroll-mt-24 flex-col gap-3"
      >
        <h2 id="co-zlepsit-h" className="text-lg font-bold tracking-heading text-foreground">
          Co zlepšit, seřazeno podle dopadu
        </h2>
        {r.improvements.length ? (
          <ol className="flex flex-col gap-3">
            {r.improvements.map((i, index) => (
              <li
                key={i.key}
                className="flex gap-3 rounded-lg border border-border bg-surface p-4"
                data-improvement={i.key}
              >
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-neutral-100 text-sm font-bold text-neutral-700 nums">
                  {index + 1}
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-foreground">{i.title}</p>
                    {impactBadge(i.kind, i.impact)}
                  </div>
                  <p className="text-sm text-neutral-700">{i.action}</p>
                  {i.kind === "missing" ? (
                    <Link
                      href="/firma/pruvodce/dokumenty"
                      className="w-fit text-sm font-semibold text-primary underline underline-offset-2"
                    >
                      Doplnit dokumenty
                    </Link>
                  ) : null}
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-muted-foreground">Podle pravidel není co zásadně zlepšovat.</p>
        )}
      </section>

      {/* 5. Detail výpočtu */}
      <details className="group rounded-lg border border-border bg-surface">
        <summary className="cursor-pointer list-none p-4 font-semibold text-foreground marker:hidden">
          <span className="inline-flex items-center gap-2">
            <ArrowRight aria-hidden className="size-4 transition-transform group-open:rotate-90" />
            Jak jsme počítali (pro zvídavé)
          </span>
        </summary>
        <div className="flex flex-col gap-6 border-t border-border p-4">
          <div className="flex flex-col gap-2">
            <h3 className="font-semibold text-foreground">Skóre: {r.score} ze 100</h3>
            <p className="text-sm text-neutral-700">
              Každé kritérium má váhu. Body se přidělují plynule mezi hranicí pro 0 bodů a hranicí
              pro plné body. Když údaj chybí, kritérium vynecháme a ostatní přepočítáme.
              {r.knockouts.length ? " Závažné překážky skóre omezují shora." : ""}
            </p>
            <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Kritéria skóre">
              <table className="w-full min-w-[36rem] text-left text-sm">
                <thead className="text-xs text-muted-foreground">
                  <tr>
                    <th scope="col" className="py-2 pr-3 font-medium">
                      Kritérium
                    </th>
                    <th scope="col" className="py-2 pr-3 font-medium">
                      Vaše hodnota
                    </th>
                    <th scope="col" className="py-2 pr-3 font-medium">
                      0 bodů → plné body
                    </th>
                    <th scope="col" className="py-2 text-right font-medium">
                      Body
                    </th>
                  </tr>
                </thead>
                <tbody className="nums">
                  {r.criteria.map((c) => (
                    <tr key={c.key} className="border-t border-border">
                      <th scope="row" className="py-2 pr-3 font-medium text-foreground">
                        <span className="inline-flex items-center gap-1">
                          {c.label}
                          <InfoTooltip term={c.label}>{c.explain}</InfoTooltip>
                        </span>
                      </th>
                      <td className="py-2 pr-3">
                        {c.fulfilment === null ? "chybí data" : criterionValue(c, c.value)}
                      </td>
                      <td className="py-2 pr-3 text-neutral-700">
                        {criterionValue(c, c.bad)} → {criterionValue(c, c.good)}
                      </td>
                      <td className="py-2 text-right">
                        {c.fulfilment === null
                          ? "—"
                          : `${formatPercent(c.points / c.weight, 0)} z ${c.weight}`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {r.knockouts.length ? (
              <ul className="flex flex-col gap-1 text-sm text-neutral-800">
                {r.knockouts.map((k) => (
                  <li key={k.key}>
                    <span className="font-semibold">{k.label}:</span> skóre nejvýš {k.scoreCap}.
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          <div className="flex flex-col gap-2">
            <h3 className="font-semibold text-foreground">Ukazatele a odkud jsou</h3>
            <dl className="grid gap-3 sm:grid-cols-2">
              {Object.entries(METRIC_INFO).map(([key, info]) => {
                const m = r.metrics[key as keyof typeof r.metrics];
                if (!m) return null;
                return (
                  <div key={key} className="flex flex-col gap-0.5 rounded-md bg-neutral-50 p-3">
                    <dt className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
                      {info.label}
                      <InfoTooltip term={info.term}>{info.explain}</InfoTooltip>
                    </dt>
                    <dd className="flex flex-col gap-0.5">
                      <span className="font-semibold text-foreground nums">
                        {metricDisplay(key, m.value)}
                      </span>
                      <span className="text-xs text-neutral-700">{m.formula}</span>
                      {m.sources.length ? (
                        <span className="text-xs text-muted-foreground">
                          Zdroj: {[...new Set(m.sources.map((s) => s.label))].join("; ")}
                        </span>
                      ) : null}
                      {m.note ? <span className="text-xs text-warning-700">{m.note}</span> : null}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </div>

          {r.capacity.terms.length ? (
            <div className="flex flex-col gap-2">
              <h3 className="font-semibold text-foreground">Rozpětí podle splatnosti</h3>
              <p className="text-sm text-neutral-700">
                Nejvyšší rozumná splátka je asi {formatCzk(r.capacity.maxMonthlyPayment ?? 0)}{" "}
                měsíčně (konzervativně {formatCzk(r.capacity.conservativeMonthlyPayment ?? 0)}). Pro
                přepočet na úvěr používáme kalkulační sazbu{" "}
                {formatPercent(r.capacity.assumedAnnualRate, 1)}, u spodní hranice{" "}
                {formatPercent(r.capacity.stressedAnnualRate, 1)} – nejsou to nabídky bank.
              </p>
              <div
                className="overflow-x-auto"
                tabIndex={0}
                role="region"
                aria-label="Rozpětí podle splatnosti"
              >
                <table className="w-full min-w-[28rem] text-left text-sm nums">
                  <thead className="text-xs text-muted-foreground">
                    <tr>
                      <th scope="col" className="py-2 pr-3 font-medium">
                        Splatnost
                      </th>
                      <th scope="col" className="py-2 pr-3 font-medium">
                        Od
                      </th>
                      <th scope="col" className="py-2 pr-3 font-medium">
                        Do
                      </th>
                      <th scope="col" className="py-2 text-right font-medium">
                        Splátka u horní hranice
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.capacity.terms.map((t) => (
                      <tr
                        key={t.termMonths}
                        className={cn(
                          "border-t border-border",
                          t.termMonths === r.capacity.defaultTermMonths && "font-semibold",
                        )}
                      >
                        <th scope="row" className="py-2 pr-3 font-medium">
                          {termLabel(t.termMonths)}
                          {t.termMonths === r.capacity.defaultTermMonths ? " (podle účelu)" : ""}
                        </th>
                        <td className="py-2 pr-3">{formatCzk(t.low)}</td>
                        <td className="py-2 pr-3">{formatCzk(t.high)}</td>
                        <td className="py-2 text-right">{formatCzk(t.monthlyAtHigh)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-muted-foreground">
                Omezení:{" "}
                {r.capacity.caps
                  .map((c) => `${c.label} (${formatCzk(Math.round(c.value))})`)
                  .join(" · ")}
                .
              </p>
            </div>
          ) : null}
          <p className="text-xs text-muted-foreground">
            Pravidla verze {analysis.rules_version ?? "—"}, výpočet {r.engineVersion}, spočítáno{" "}
            {formatDate(analysis.created_at)}. Výpočet je deterministický – AI do čísel nezasahuje.
          </p>
        </div>
      </details>

      {/* 6. Akce */}
      <div className="sticky bottom-0 z-20 -mx-4 flex flex-col gap-2 border-t border-border bg-background/95 px-4 py-4 backdrop-blur sm:static sm:mx-0 sm:flex-row sm:border-0 sm:bg-transparent sm:px-0 sm:backdrop-blur-none">
        {insolvent ? (
          <Link
            href="/firma/pruvodce/poradce"
            className={cn(buttonVariants({ size: "lg" }), "sm:flex-1")}
          >
            <MessagesSquare aria-hidden />
            Probrat s poradcem
          </Link>
        ) : (
          <>
            <Link
              href="/firma/pruvodce/balicek"
              className={cn(buttonVariants({ size: "lg" }), "sm:flex-1")}
            >
              Připravit balíček pro banku
            </Link>
            <Link
              href="/firma/pruvodce/poradce"
              className={cn(buttonVariants({ size: "lg", variant: "secondary" }), "sm:flex-1")}
            >
              <MessagesSquare aria-hidden />
              Probrat s poradcem
            </Link>
          </>
        )}
      </div>
      <p className="-mt-4 text-center text-sm text-muted-foreground">
        Něco nesedí?{" "}
        <Link
          href="/firma/pruvodce/dokumenty"
          className="font-semibold text-primary underline underline-offset-2"
        >
          Upravit podklady
        </Link>
      </p>
    </div>
  );
}

export default function ResultPage() {
  return (
    <div className="container-page flex max-w-4xl flex-col gap-8 py-8 sm:py-12">
      <Stepper steps={WIZARD_STEPS} current={4} nextHint="Dál: balíček pro banku" />
      <Suspense
        fallback={
          <LoadingRegion label="Počítáme připravenost…">
            <Skeleton className="h-56 w-full rounded-xl" />
            <div className="grid gap-4 md:grid-cols-3">
              <Skeleton className="h-40 rounded-lg" />
              <Skeleton className="h-40 rounded-lg" />
              <Skeleton className="h-40 rounded-lg" />
            </div>
          </LoadingRegion>
        }
      >
        <Content />
      </Suspense>
    </div>
  );
}
