"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Building2, RefreshCw, SlidersHorizontal } from "lucide-react";
import { routes } from "@/config/site";
import { formatCzk, formatDecimal, formatNumber, formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";
import { defaultCalculatorConfig } from "@/lib/scoring/config";
import type { CalculatorInput } from "@/lib/scoring/schema";
import { maxAffordableAmount, simulateLoan, type SimulationVerdict } from "@/lib/scoring/simulator";
import {
  KIND_LABELS,
  formatRateRange,
  matchCatalog,
  type CatalogMatch,
  type PublicProvider,
} from "@/lib/banks/catalog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { Skeleton } from "@/components/ui/skeleton";

type Estimate = {
  rangeMax: number | null;
  termMonths: number;
  annualCashProfit: number;
  existingMonthlyPayments: number;
};

const AMOUNT_STEP = 10_000;
const yearsLabel = (years: number) =>
  `${formatNumber(years)} ${years === 1 ? "rok" : years < 5 ? "roky" : "let"}`;
const roundStep = (n: number) => Math.round(n / AMOUNT_STEP) * AMOUNT_STEP;

const VERDICT: Record<
  SimulationVerdict,
  { label: string; text: string; tone: "success" | "warning" | "error"; bar: string }
> = {
  komfortni: {
    label: "Pohodlné splácení",
    text: "Splátku zisk pokryje s rezervou. Takhle to banky vidí rády.",
    tone: "success",
    bar: "bg-success-500",
  },
  napjate: {
    label: "Na hraně",
    text: "Splátku zisk pokryje, ale rezerva je malá. Banka bude chtít vidět stabilní výsledky.",
    tone: "warning",
    bar: "bg-warning-500",
  },
  riskantni: {
    label: "Příliš vysoká splátka",
    text: "Zisk by na splátky nestačil s rezervou, kterou banky obvykle chtějí. Zkuste nižší částku nebo delší splatnost.",
    tone: "error",
    bar: "bg-error-500",
  },
};

/**
 * Simulátor „Co kdyby“: posuvníky částky a splatnosti → splátka v rozpětí sazeb, krytí
 * splátek ziskem a verdikt. Vše se počítá v prohlížeči deterministicky (lib/scoring/simulator).
 */
export function LoanSimulator({
  estimate,
  amount,
  termMonths,
  onAmountChange,
  onTermChange,
}: {
  estimate: Estimate;
  amount: number;
  termMonths: number;
  onAmountChange: (n: number) => void;
  onTermChange: (n: number) => void;
}) {
  const config = defaultCalculatorConfig;
  const maxAmount = Math.max(1_000_000, roundStep((estimate.rangeMax ?? 0) * 2), roundStep(amount));
  const sim = simulateLoan({ ...estimate, amount, termMonths }, config);
  const affordable = roundStep(
    Math.floor(maxAffordableAmount({ ...estimate, termMonths }, config) / AMOUNT_STEP) *
      AMOUNT_STEP,
  );
  const verdict = VERDICT[sim.verdict];
  // Měřák krytí: 0 až 2,5× (víc už je „jistota“); značky pro minimum a pohodlí.
  const scaleMax = 2.5;
  const pct = (v: number) => `${Math.min(100, (v / scaleMax) * 100)}%`;
  const years = termMonths / 12;

  return (
    <section
      aria-labelledby="simulator-nadpis"
      className="flex flex-col gap-6 rounded-xl border border-border bg-surface p-5 shadow-sm sm:p-8"
    >
      <div className="flex flex-col gap-1">
        <h3
          id="simulator-nadpis"
          className="flex items-center gap-2 text-xl font-bold tracking-heading text-foreground"
        >
          <SlidersHorizontal aria-hidden className="size-5 text-primary" />
          Co kdyby? Vyzkoušejte si splátku
        </h3>
        <p className="text-[0.9375rem] leading-7 text-neutral-700">
          Posuňte částku a dobu splácení. Hned uvidíte měsíční splátku a jestli ji zisk firmy unese.
        </p>
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <RangeField
          id="sim-castka"
          label="Výše úvěru"
          value={amount}
          min={100_000}
          max={maxAmount}
          step={AMOUNT_STEP}
          display={formatCzk(amount)}
          valueText={formatCzk(amount)}
          onChange={onAmountChange}
        />
        <RangeField
          id="sim-splatnost"
          label="Doba splácení"
          value={termMonths}
          min={12}
          max={240}
          step={12}
          display={yearsLabel(years)}
          valueText={`${termMonths} měsíců`}
          onChange={onTermChange}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-[1.2fr_1fr]">
        <div className="flex flex-col gap-1 rounded-lg bg-primary-soft p-5" aria-live="polite">
          <span className="text-sm font-semibold text-petrol-800">Měsíční splátka zhruba</span>
          <span
            data-testid="simulator-splatka"
            className="text-3xl font-extrabold tracking-display text-foreground tabular-nums sm:text-4xl"
          >
            {formatCzk(sim.payment.mid)}
          </span>
          <span className="text-sm text-neutral-700">
            podle sazby {formatCzk(sim.payment.low)} až {formatCzk(sim.payment.high)}{" "}
            <span className="whitespace-nowrap">
              ({formatRateRange(sim.rates.low * 100, sim.rates.high * 100)})
            </span>
          </span>
        </div>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-1">
          <div className="rounded-lg border border-border p-4">
            <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Úroky celkem
            </dt>
            <dd className="text-lg font-bold text-foreground tabular-nums">
              {formatCzk(sim.totalInterest)}
            </dd>
          </div>
          <div className="rounded-lg border border-border p-4">
            <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Zbude měsíčně
            </dt>
            <dd
              className={cn(
                "text-lg font-bold tabular-nums",
                sim.monthlyBuffer < 0 ? "text-error-700" : "text-foreground",
              )}
            >
              {formatCzk(sim.monthlyBuffer)}
            </dd>
          </div>
        </dl>
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-1 text-sm font-semibold text-foreground">
            Krytí splátek ziskem
            <InfoTooltip term="Krytí splátek (DSCR)">
              Kolikrát zisk pokryje všechny splátky (stávající i novou). Banky obvykle chtějí aspoň{" "}
              {formatDecimal(config.minDscr)}×, tedy rezervu pro horší časy. Počítáme se sazbou{" "}
              {formatPercent(sim.rates.mid)}, stejně jako u odhadu výše.
            </InfoTooltip>
          </span>
          <Badge tone={verdict.tone} data-testid="simulator-verdikt">
            {verdict.label}
            {sim.dscr !== null ? ` · ${formatDecimal(sim.dscr, 1)}×` : ""}
          </Badge>
        </div>
        <div className="relative h-3 rounded-full bg-neutral-100" aria-hidden>
          <div
            className={cn("h-3 rounded-full transition-[width] duration-300", verdict.bar)}
            style={{ width: sim.dscr === null ? "100%" : pct(sim.dscr) }}
          />
          <span
            className="absolute -top-1 h-5 w-0.5 bg-neutral-700"
            style={{ left: pct(config.minDscr) }}
          />
          <span
            className="absolute -top-1 h-5 w-0.5 bg-neutral-400"
            style={{ left: pct(config.comfortDscr) }}
          />
        </div>
        <div className="relative h-4 text-xs text-muted-foreground" aria-hidden>
          <span className="absolute -translate-x-1/2" style={{ left: pct(config.minDscr) }}>
            minimum
          </span>
          <span className="absolute -translate-x-1/3" style={{ left: pct(config.comfortDscr) }}>
            pohodlí
          </span>
        </div>
        <p className="text-[0.9375rem] leading-7 text-neutral-700">{verdict.text}</p>
        {affordable > 0 ? (
          <p className="flex flex-col gap-2 text-[0.9375rem] text-neutral-800 sm:flex-row sm:items-center sm:justify-between">
            <span>
              Při splácení {yearsLabel(years)} zisk unese nejvýš asi{" "}
              <strong>{formatCzk(affordable)}</strong>.
            </span>
            {Math.abs(affordable - amount) >= AMOUNT_STEP ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => onAmountChange(Math.max(100_000, affordable))}
              >
                <RefreshCw aria-hidden /> Nastavit tuto částku
              </Button>
            ) : null}
          </p>
        ) : (
          <p className="text-[0.9375rem] text-neutral-800">
            Při současném zisku a splátkách teď zisk na další splátku nestačí.
          </p>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        Splátka je orientační, počítaná jako anuita bez poplatků a pojištění. Sazby{" "}
        {formatRateRange(sim.rates.low * 100, sim.rates.high * 100)} jsou předpoklad pro výpočet, ne
        nabídka.
      </p>
    </section>
  );
}

function RangeField({
  id,
  label,
  value,
  min,
  max,
  step,
  display,
  valueText,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  valueText: string;
  onChange: (n: number) => void;
}) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-[0.9375rem] font-semibold text-foreground">
          {label}
        </label>
        <output htmlFor={id} className="text-lg font-bold text-foreground tabular-nums">
          {display}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={Math.min(max, Math.max(min, value))}
        aria-valuetext={valueText}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-11 w-full cursor-pointer accent-[var(--color-primary)] focus-visible:outline-none [&::-webkit-slider-thumb]:size-6"
      />
    </div>
  );
}

type CatalogState =
  { status: "loading" } | { status: "error" } | { status: "ready"; providers: PublicProvider[] };

/**
 * „Kdo by vás mohl financovat“ – veřejný přehled se stáhne a páruje se v prohlížeči,
 * zadaná čísla nikam neodcházejí.
 */
export function ProviderMatches({
  input,
  aresIsOsvc = null,
  amount,
  termMonths,
}: {
  input: CalculatorInput;
  /** Forma podnikání z ARES (null = nevíme). */
  aresIsOsvc?: boolean | null;
  amount: number;
  termMonths: number;
}) {
  const [state, setState] = React.useState<CatalogState>({ status: "loading" });
  const [attempt, setAttempt] = React.useState(0);

  React.useEffect(() => {
    let cancelled = false;
    fetch("/api/banky")
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((data: { providers: PublicProvider[] }) => {
        if (!cancelled) setState({ status: "ready", providers: data.providers });
      })
      .catch(() => {
        if (!cancelled) setState({ status: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const foundedYear = input.refine?.foundedYear ?? null;
  const historyMonths =
    foundedYear !== null ? Math.max(0, (new Date().getFullYear() - foundedYear) * 12) : null;
  const matches: CatalogMatch[] =
    state.status === "ready" && input.purpose !== "osobni"
      ? matchCatalog(state.providers, {
          purpose: input.purpose,
          amount,
          termMonths,
          historyMonths,
          isOsvc: input.refine?.osvcMode ? true : aresIsOsvc,
        })
          .filter((m) => m.fit !== "spis_ne")
          .slice(0, 3)
      : [];

  return (
    <section aria-labelledby="kdo-financuje" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h3
          id="kdo-financuje"
          className="flex items-center gap-2 text-xl font-bold tracking-heading text-foreground"
        >
          <Building2 aria-hidden className="size-5 text-primary" />
          Kdo by vás mohl financovat
        </h3>
        <p className="text-[0.9375rem] leading-7 text-neutral-700">
          Podle účelu, částky {formatCzk(amount)} a splatnosti z přehledu poskytovatelů. Je to jen
          orientace – vybrat a vyjednat podmínky vám pomůže poradce.
        </p>
      </div>

      {state.status === "loading" ? (
        <div className="grid gap-3 sm:grid-cols-3" aria-busy="true" aria-label="Načítáme přehled">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-36 rounded-lg" />
          ))}
        </div>
      ) : state.status === "error" ? (
        <div className="flex flex-col items-start gap-3 rounded-lg border border-border p-4 text-[0.9375rem] text-neutral-800">
          Přehled poskytovatelů se teď nepodařilo načíst.
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => {
              setState({ status: "loading" });
              setAttempt((n) => n + 1);
            }}
          >
            <RefreshCw aria-hidden /> Zkusit znovu
          </Button>
        </div>
      ) : matches.length === 0 ? (
        <p className="rounded-lg border border-border p-4 text-[0.9375rem] text-neutral-800">
          Pro tuto kombinaci v přehledu nikoho nemáme. Poradce zná i další možnosti – zkuste upravit
          částku nebo splatnost, případně se ozvěte.
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-3" data-testid="kdo-financuje-seznam">
          {matches.map((m) => (
            <li
              key={m.provider.id}
              className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-4"
            >
              <span className="font-bold text-foreground">{m.provider.name}</span>
              <span className="text-xs text-muted-foreground">{KIND_LABELS[m.provider.kind]}</span>
              {formatRateRange(m.provider.rateFrom, m.provider.rateTo) ? (
                <span className="text-lg font-extrabold text-foreground tabular-nums">
                  {formatRateRange(m.provider.rateFrom, m.provider.rateTo)}
                </span>
              ) : null}
              <Badge tone={m.fit === "vhodny" ? "success" : "info"} className="w-fit">
                {m.fit === "vhodny" ? "Sedí na zadání" : "Možná"}
              </Badge>
              {m.unknown.length ? (
                <span className="text-xs text-neutral-700">Ověřit: {m.unknown.join(", ")}</span>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      <Link
        href={routes.banks}
        className="inline-flex min-h-11 w-fit items-center gap-1.5 text-[0.9375rem] font-semibold text-primary underline decoration-petrol-300 underline-offset-4 hover:decoration-primary"
      >
        Celý přehled bank a zkušeností <ArrowRight aria-hidden className="size-4" />
      </Link>
    </section>
  );
}

/** Obě hlubší sekce výsledku se sdíleným stavem posuvníků. */
export function DeepDive({
  input,
  estimate,
  aresIsOsvc = null,
}: {
  input: CalculatorInput;
  estimate: Estimate;
  aresIsOsvc?: boolean | null;
}) {
  const [amount, setAmount] = React.useState(() =>
    Math.max(100_000, roundStep(estimate.rangeMax ?? 500_000)),
  );
  const [termMonths, setTermMonths] = React.useState(estimate.termMonths);
  return (
    <>
      <LoanSimulator
        estimate={estimate}
        amount={amount}
        termMonths={termMonths}
        onAmountChange={setAmount}
        onTermChange={setTermMonths}
      />
      <ProviderMatches
        input={input}
        aresIsOsvc={aresIsOsvc}
        amount={amount}
        termMonths={termMonths}
      />
    </>
  );
}
