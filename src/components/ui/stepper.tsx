import * as React from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export interface StepperProps {
  steps: string[];
  /** Aktuální krok, číslováno od 1. */
  current: number;
  /** Co se stane po tomto kroku (princip 3). Výchozí: název dalšího kroku. */
  nextHint?: React.ReactNode;
  className?: string;
}

/**
 * Postup průvodcem: „Krok 2 z 5“. Na mobilu kompaktní lišta, od md seznam kroků.
 */
export function Stepper({ steps, current, nextHint, className }: StepperProps) {
  const total = steps.length;
  const index = Math.min(Math.max(current, 1), total);
  const next = index < total ? steps[index] : null;

  return (
    <nav aria-label="Postup" className={cn("flex flex-col gap-3", className)}>
      {/* Kompaktní souhrn – vždy viditelný */}
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="text-sm font-semibold text-foreground">
          <span className="text-primary">
            Krok {index} z {total}
          </span>
          <span className="text-muted-foreground"> · </span>
          {steps[index - 1]}
        </p>
        {nextHint !== null && (nextHint || next) ? (
          <p className="text-sm text-muted-foreground">
            {nextHint ?? (
              <>
                Dál: <span className="font-medium text-neutral-700">{next}</span>
              </>
            )}
          </p>
        ) : null}
      </div>

      {/* Segmentová lišta */}
      <div aria-hidden className="flex gap-1.5">
        {steps.map((step, i) => (
          <span
            key={step}
            className={cn(
              "h-1.5 flex-1 rounded-full transition-colors duration-(--duration-slow)",
              i < index ? "bg-primary" : "bg-neutral-200",
            )}
          />
        ))}
      </div>

      {/* Seznam kroků pro čtečky a desktop */}
      <ol className="sr-only md:not-sr-only md:flex md:flex-wrap md:gap-x-6 md:gap-y-2">
        {steps.map((step, i) => {
          const number = i + 1;
          const state = number < index ? "done" : number === index ? "current" : "upcoming";
          return (
            <li
              key={step}
              aria-current={state === "current" ? "step" : undefined}
              className={cn(
                "flex items-center gap-2 text-sm",
                state === "current" && "font-semibold text-foreground",
                state === "done" && "text-neutral-700",
                state === "upcoming" && "text-muted-foreground",
              )}
            >
              <span
                className={cn(
                  "grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold",
                  state === "done" && "bg-primary text-primary-foreground",
                  state === "current" && "border-2 border-primary text-primary",
                  state === "upcoming" && "border border-border-strong text-muted-foreground",
                )}
              >
                {state === "done" ? (
                  <Check aria-hidden className="size-3.5" strokeWidth={3} />
                ) : (
                  number
                )}
              </span>
              <span>
                {step}
                {state === "done" ? <span className="sr-only"> (hotovo)</span> : null}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
