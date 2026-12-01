"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Info } from "lucide-react";
import { routes } from "@/config/site";
import { formatDecimal, formatPercent } from "@/lib/format";
import { defaultCalculatorConfig } from "@/lib/scoring/config";
import type { CalculatorResult } from "@/lib/scoring/calculator";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MoneyValue } from "@/components/ui/money-value";
import { ProgressRing } from "@/components/ui/progress-ring";

const levelText = {
  high: "Na úvěr jste dobře připraveni. S kompletními podklady máte dobrou výchozí pozici.",
  medium: "Úvěr je reálný, ale banka bude mít otázky. Zaměřte se na doporučení níže.",
  low: "Teď by to bylo těžké. Doporučení níže ukazují, kde začít.",
} as const;

const limitedByText = {
  cashflow: "Výši teď určuje hlavně to, kolik ze zisku zbude na novou splátku.",
  turnover: "Výši teď omezuje hlavně velikost obratu.",
  maximum:
    "Částka narazila na strop kalkulačky. U vyšších úvěrů posoudí situaci poradce individuálně.",
  none: "",
} as const;

export const CalculatorResultView = React.forwardRef<
  HTMLHeadingElement,
  { result: CalculatorResult; onSignupClick: () => void }
>(function CalculatorResultView({ result, onSignupClick }, ref) {
  if (result.kind === "consumer") {
    return (
      <section aria-labelledby="vysledek-title" className="flex flex-col gap-4" aria-live="polite">
        <h2
          id="vysledek-title"
          ref={ref}
          tabIndex={-1}
          className="text-2xl font-bold tracking-heading text-foreground outline-none"
        >
          Tohle je mimo naši službu
        </h2>
        <Alert tone="warning" title="Pomáháme jen s podnikatelskými úvěry">
          {result.message} Pokud jde o podnikání, vyberte prosím jiný účel.
        </Alert>
      </section>
    );
  }

  const config = defaultCalculatorConfig;

  return (
    <section aria-labelledby="vysledek-title" className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h2
          id="vysledek-title"
          ref={ref}
          tabIndex={-1}
          className="scroll-mt-24 text-2xl font-bold tracking-heading text-foreground outline-none sm:text-3xl"
        >
          Váš orientační výsledek
        </h2>
        <p className="text-sm text-muted-foreground">Přepočítá se, jakmile změníte údaje nahoře.</p>
      </div>

      <div className="grid gap-6 rounded-xl border border-border bg-surface p-5 shadow-sm sm:p-8 md:grid-cols-[auto_1fr] md:items-center">
        <ProgressRing value={result.score} className="mx-auto" />
        <div className="flex flex-col gap-4" aria-live="polite">
          <div className="flex flex-col gap-1">
            <p className="text-sm font-semibold text-muted-foreground">Orientační výše úvěru</p>
            {result.range ? (
              <MoneyValue min={result.range.min} max={result.range.max} size="xl" />
            ) : (
              <p className="text-2xl font-bold tracking-heading text-foreground">
                Úvěr teď spíš nereálný
              </p>
            )}
            {result.range && result.limitedBy !== "none" ? (
              <p className="text-sm text-muted-foreground">{limitedByText[result.limitedBy]}</p>
            ) : null}
          </div>
          <p className="text-[0.9375rem] leading-7 text-neutral-700">{levelText[result.level]}</p>
          {result.feasible ? (
            <div className="flex flex-col gap-2">
              <p className="text-sm font-semibold text-muted-foreground">Vhodné typy financování</p>
              <ul className="flex flex-wrap gap-2">
                {result.products.map((product) => (
                  <li key={product}>
                    <Badge tone="primary">{product}</Badge>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <h3 className="text-xl font-bold tracking-heading text-foreground">
          3 nejdůležitější doporučení
        </h3>
        <ol className="flex flex-col gap-3">
          {result.recommendations.map((recommendation, index) => (
            <li
              key={recommendation.id}
              className="flex gap-4 rounded-lg border border-border bg-surface p-4 sm:p-5"
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary-soft text-sm font-bold text-primary">
                {index + 1}
              </span>
              <div className="flex flex-col gap-1">
                <p className="font-semibold text-foreground">{recommendation.title}</p>
                <p className="text-[0.9375rem] leading-6 text-neutral-700">{recommendation.text}</p>
                {recommendation.href ? (
                  <Link
                    href={recommendation.href}
                    className="mt-1 inline-flex w-fit items-center gap-1 text-sm font-semibold text-primary underline underline-offset-4"
                  >
                    Přečíst průvodce <ArrowRight aria-hidden className="size-3.5" />
                  </Link>
                ) : null}
              </div>
            </li>
          ))}
        </ol>
      </div>

      <Alert tone="info" title="Orientační odhad, ne nabídka úvěru">
        Výsledek vychází jen z údajů, které jste zadali, a ze zjednodušených předpokladů. Není to
        nabídka, příslib úvěru ani úrokové sazby. O úvěru vždy rozhoduje banka podle kompletních
        podkladů.
      </Alert>

      <div className="flex flex-col gap-4 rounded-xl bg-primary-soft p-6 sm:p-8">
        <div className="flex flex-col gap-1">
          <p className="text-xl font-bold text-foreground">Chcete přesnější odpověď?</p>
          <p className="text-[0.9375rem] leading-7 text-neutral-700">
            Nahrajte doklady a za pár minut dostanete výsledek z reálných čísel, seznam toho, co
            chybí, a balíček pro banku. Zdarma.
          </p>
        </div>
        <Button asChild size="lg" className="w-full sm:w-fit">
          <Link href={routes.signup} onClick={onSignupClick}>
            Připravit podklady zdarma <ArrowRight aria-hidden />
          </Link>
        </Button>
      </div>

      <details className="group rounded-lg border border-border bg-surface">
        <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-4 font-semibold text-foreground [&::-webkit-details-marker]:hidden">
          <Info aria-hidden className="size-4 text-primary" />
          Jak jsme počítali
        </summary>
        <div className="flex flex-col gap-3 px-5 pb-5 text-sm leading-6 text-neutral-700">
          <p>
            Ze zisku jsme spočítali, jakou roční splátku by banka mohla akceptovat (zisk ÷{" "}
            {formatDecimal(config.minDscr)}), a odečetli současné splátky. Zbytek jsme přepočítali
            na jistinu při splatnosti {result.metrics.termMonths} měsíců a orientační sazbě{" "}
            {formatPercent(config.assumedAnnualRate)} ročně. Sazba slouží jen k výpočtu, není to
            nabídka.
          </p>
          <p>
            Výši jsme omezili i podle obratu a zaokrouhlili dolů. Rozpětí ukazuje rozumnou
            opatrnost.
          </p>
          <ul className="grid gap-1 sm:grid-cols-2">
            {result.factors.map((factor) => (
              <li
                key={factor.id}
                className="flex justify-between gap-3 border-b border-border py-1.5"
              >
                <span>{factor.label}</span>
                <span className="font-semibold text-foreground nums">
                  {formatDecimal(factor.points, 0)} / {factor.max}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">Verze výpočtu {result.configVersion}</p>
        </div>
      </details>
    </section>
  );
});
