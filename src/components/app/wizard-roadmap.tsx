"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export type RoadmapStep = {
  label: string;
  href: string;
  /** Krátké vysvětlení kroku pro laika (desktop). */
  hint: string;
  /** Části cesty, které k tomuto kroku patří. */
  match: string[];
};

export const FIRM_ROADMAP: RoadmapStep[] = [
  {
    label: "Firma",
    href: "/firma/pruvodce/ico",
    hint: "IČO a ověření v registrech",
    match: ["/ico"],
  },
  {
    label: "Účel",
    href: "/firma/pruvodce/ucel",
    hint: "Na co a kolik potřebujete",
    match: ["/ucel", "/posouzeni"],
  },
  {
    label: "Dokumenty",
    href: "/firma/pruvodce/dokumenty",
    hint: "Nahrajete, my přečteme čísla",
    match: ["/dokumenty"],
  },
  {
    label: "Výsledek",
    href: "/firma/pruvodce/vysledek",
    hint: "Skóre a odhad úvěru",
    match: ["/vysledek"],
  },
  {
    label: "Balíček",
    href: "/firma/pruvodce/balicek",
    hint: "PDF pro banku a předání poradci",
    match: ["/balicek", "/poradce"],
  },
];

const STORAGE_KEY = "pruvodce-posledni-krok";
/** Délka „projetí“ jednoho úseku čáry (ms); celé animace se vypínají při prefers-reduced-motion. */
const SEGMENT_MS = 420;

export function stepForPath(pathname: string, steps: RoadmapStep[] = FIRM_ROADMAP) {
  const index = steps.findIndex((s) => s.match.some((m) => pathname.includes(m)));
  return index === -1 ? 1 : index + 1;
}

/**
 * Roadmapa průvodce: tečky spojené čárou. Na mobilu vodorovně nahoře, od lg svisle v levém sloupci
 * (sticky). Při přechodu na další krok se čára animovaně „projede“ z předchozího kroku a tečky se
 * postupně rozsvítí. Hotové kroky jsou odkazy zpět.
 */
export function WizardRoadmap({ steps = FIRM_ROADMAP }: { steps?: RoadmapStep[] }) {
  const pathname = usePathname();
  const current = stepForPath(pathname, steps);
  const total = steps.length;
  // Kde čára začíná (předchozí navštívený krok) → kam dojede (aktuální krok).
  const [shown, setShown] = React.useState(current);
  const [from, setFrom] = React.useState(current);
  // Bez přechodu při skoku na výchozí pozici; s přechodem při „projetí“ na aktuální krok.
  const [animate, setAnimate] = React.useState(false);
  // Výplň se ukáže až po nastavení výchozí pozice, aby čára neproblikla na konci a neskočila zpět.
  const [ready, setReady] = React.useState(false);

  // Předchozí krok při navigaci uvnitř průvodce (layout se nepřemontuje).
  const lastStep = React.useRef<number | null>(null);

  React.useEffect(() => {
    let previous = lastStep.current ?? current;
    if (lastStep.current === null) {
      try {
        const stored = Number(sessionStorage.getItem(STORAGE_KEY));
        if (stored >= 1 && stored <= total) previous = stored;
      } catch {
        // Úložiště nemusí být dostupné – bez animace.
      }
    }
    // Stav se mění až v dalších snímcích: nejdřív čára stojí na předchozím kroku, pak dojede na aktuální.
    // Zápis do úložiště až v posledním snímku – v StrictMode se první (zrušený) běh efektu nepočítá.
    let frame = requestAnimationFrame(() => {
      setAnimate(false);
      setReady(true);
      setFrom(previous);
      setShown(previous);
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => {
          lastStep.current = current;
          try {
            sessionStorage.setItem(STORAGE_KEY, String(current));
          } catch {
            // bez úložiště
          }
          setAnimate(true);
          setShown(current);
        });
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [current, total]);

  const span = Math.max(Math.abs(shown - from), Math.abs(current - from), 1);
  const duration = animate ? span * SEGMENT_MS : 0;
  const fill = total > 1 ? ((shown - 1) / (total - 1)) * 100 : 100;
  const next = current < total ? steps[current] : null;

  return (
    <nav
      aria-label="Postup"
      className="flex flex-col gap-4 lg:sticky lg:top-24 lg:gap-6 lg:self-start lg:pt-12"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 lg:flex-col lg:gap-1">
        <p className="text-sm font-semibold text-foreground">
          <span className="text-primary">
            Krok {current} z {total}
          </span>
          <span className="text-muted-foreground"> · </span>
          {steps[current - 1].label}
        </p>
        {next ? (
          <p className="text-sm text-muted-foreground">
            Dál: <span className="font-medium text-neutral-700">{next.label}</span>
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">Poslední krok</p>
        )}
      </div>

      <div className="relative">
        {/* Čára: podklad + animovaná výplň (vodorovně na mobilu, svisle od lg) */}
        <div
          aria-hidden
          className="absolute inset-x-8 top-3 h-0.5 rounded-full bg-neutral-200 lg:hidden"
        >
          <div
            className="h-full rounded-full bg-linear-to-r from-petrol-500 to-petrol-600 transition-[width] ease-(--ease-standard) motion-reduce:transition-none"
            style={{
              width: `${fill}%`,
              transitionDuration: `${duration}ms`,
              opacity: ready ? 1 : 0,
            }}
          />
        </div>
        <div
          aria-hidden
          className="absolute inset-y-3 left-3 hidden w-0.5 -translate-x-1/2 rounded-full bg-neutral-200 lg:block"
        >
          <div
            className="w-full rounded-full bg-linear-to-b from-petrol-500 to-petrol-600 transition-[height] ease-(--ease-standard) motion-reduce:transition-none"
            style={{
              height: `${fill}%`,
              transitionDuration: `${duration}ms`,
              opacity: ready ? 1 : 0,
            }}
          />
        </div>

        <ol className="relative flex justify-between lg:flex-col lg:gap-0">
          {steps.map((step, i) => {
            const number = i + 1;
            const lit = number <= shown;
            const state = number < current ? "done" : number === current ? "current" : "upcoming";
            // Tečka se rozsvítí ve chvíli, kdy k ní čára dojede.
            const delay = animate && lit && number > from ? (number - from) * SEGMENT_MS * 0.85 : 0;
            const dot = (
              <span className="relative grid size-6 shrink-0 place-items-center">
                {state === "current" ? (
                  <span
                    aria-hidden
                    className="absolute inset-0 rounded-full bg-petrol-400/40 motion-safe:animate-ping"
                    style={{ animationDuration: "2.4s" }}
                  />
                ) : null}
                <span
                  aria-hidden
                  className={cn(
                    "relative grid size-6 place-items-center rounded-full border-2 text-[0.6875rem] font-extrabold transition-[background-color,border-color,color,transform] duration-300 motion-reduce:transition-none",
                    lit && state !== "upcoming"
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-neutral-300 bg-surface text-muted-foreground",
                    state === "current" && lit && "scale-110 ring-4 ring-petrol-100",
                  )}
                  style={{
                    transitionDelay: `${delay}ms`,
                    transitionDuration: animate ? undefined : "0ms",
                  }}
                >
                  {state === "done" ? <Check className="size-3.5" strokeWidth={3} /> : number}
                </span>
              </span>
            );
            const text = (
              <span className="hidden min-w-0 flex-col lg:flex">
                <span
                  className={cn(
                    "text-[0.9375rem] leading-6",
                    state === "current"
                      ? "font-bold text-foreground"
                      : "font-medium text-neutral-700",
                    state === "upcoming" && "text-muted-foreground",
                  )}
                >
                  {step.label}
                </span>
                <span className="text-xs leading-5 text-muted-foreground">{step.hint}</span>
              </span>
            );
            const sr = (
              <span className="sr-only">
                {step.label}
                {state === "done" ? " (hotovo)" : state === "current" ? " (aktuální krok)" : ""}
              </span>
            );
            return (
              <li
                key={step.href}
                aria-current={state === "current" ? "step" : undefined}
                className="flex w-16 flex-col items-center gap-1.5 lg:h-18 lg:w-auto lg:flex-row lg:items-start lg:gap-3 lg:last:h-6"
              >
                {state === "done" ? (
                  <Link
                    href={step.href}
                    className="group flex flex-col items-center gap-1.5 rounded-md lg:flex-row lg:items-start lg:gap-3"
                  >
                    {dot}
                    {text}
                    {sr}
                  </Link>
                ) : (
                  <>
                    {dot}
                    {text}
                    {sr}
                  </>
                )}
                <span
                  aria-hidden
                  className={cn(
                    "text-[0.6875rem] font-semibold sm:text-xs lg:hidden",
                    state === "current" ? "text-primary" : "text-muted-foreground",
                  )}
                >
                  {step.label}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
    </nav>
  );
}
