"use client";

import * as React from "react";
import {
  Building2,
  Car,
  CircleAlert,
  Factory,
  HelpCircle,
  House,
  RefreshCw,
  Store,
  type LucideIcon,
} from "lucide-react";
import { LOAN_PURPOSES, purposeLabels, type LoanPurpose } from "@/lib/scoring/config";
import { cn } from "@/lib/utils";

/** Dlaždice účelu: ikona + krátký název + příklad (celý popis je v purposeLabels pro čtečky). */
const PURPOSE_TILES: Record<LoanPurpose, { icon: LucideIcon; title: string; example: string }> = {
  provoz: { icon: Store, title: "Provoz firmy", example: "zásoby, mzdy, zakázky" },
  stroje: { icon: Factory, title: "Stroje a technologie", example: "výroba, IT, vybavení" },
  vozidla: { icon: Car, title: "Firemní vozidla", example: "dodávka, užitkové auto" },
  nemovitost: { icon: Building2, title: "Nemovitost", example: "provozovna, sklad, dílna" },
  refinancovani: { icon: RefreshCw, title: "Refinancování", example: "levnější stávající úvěr" },
  jine: { icon: HelpCircle, title: "Něco jiného", example: "jiný podnikatelský účel" },
  osobni: { icon: House, title: "Osobní potřeba", example: "bydlení, rodinné auto" },
};

type Props = {
  name: string;
  legend?: string;
  error?: string;
  /** Zobrazit i „Osobní potřeba“ (kalkulačka ji umí rozpoznat a vysvětlit). */
  includePersonal?: boolean;
  /** Řízená varianta (react-hook-form)… */
  value?: LoanPurpose | "";
  onChange?: (value: LoanPurpose) => void;
  onBlur?: () => void;
  /** …nebo neřízená (formulář se server action). */
  defaultValue?: LoanPurpose | "";
};

/**
 * Výběr účelu úvěru jako dlaždice s ikonami (radio skupina). Na mobilu 2 sloupce, víc možností
 * vidět najednou než v rozbalovacím seznamu a jedno ťuknutí místo dvou.
 */
export const PurposeTiles = React.forwardRef<HTMLInputElement, Props>(function PurposeTiles(
  {
    name,
    legend = "Na co peníze potřebujete?",
    error,
    includePersonal = false,
    value,
    onChange,
    onBlur,
    defaultValue,
  },
  ref,
) {
  const errorId = React.useId();
  const purposes = LOAN_PURPOSES.filter((p) => includePersonal || p !== "osobni");
  return (
    <fieldset
      aria-describedby={error ? errorId : undefined}
      aria-invalid={error ? true : undefined}
      className="flex flex-col gap-3"
    >
      <legend className="mb-3 text-[0.9375rem] font-semibold text-foreground">{legend}</legend>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {purposes.map((p, index) => {
          const tile = PURPOSE_TILES[p];
          const Icon = tile.icon;
          const personal = p === "osobni";
          return (
            <label
              key={p}
              className={cn(
                "group relative flex cursor-pointer flex-col gap-2 rounded-lg border-2 border-border bg-surface p-3.5 transition-[border-color,background-color,box-shadow] duration-200",
                "hover:border-petrol-300 has-checked:border-primary has-checked:bg-petrol-50 has-checked:shadow-sm",
                "has-focus-visible:ring-4 has-focus-visible:ring-petrol-200",
                personal && "border-dashed",
              )}
            >
              <input
                ref={index === 0 ? ref : undefined}
                type="radio"
                name={name}
                value={p}
                {...(value !== undefined
                  ? { checked: value === p, onChange: () => onChange?.(p) }
                  : { defaultChecked: defaultValue === p })}
                onBlur={onBlur}
                required
                className="sr-only"
                aria-label={purposeLabels[p]}
              />
              <span
                className={cn(
                  "grid size-10 place-items-center rounded-md transition-colors group-has-checked:bg-primary group-has-checked:text-primary-foreground",
                  personal ? "bg-neutral-100 text-neutral-600" : "bg-petrol-50 text-primary",
                )}
              >
                <Icon className="size-5" aria-hidden />
              </span>
              <span className="flex flex-col">
                <span className="text-[0.9375rem] leading-5 font-semibold text-foreground">
                  {tile.title}
                </span>
                <span className="text-xs leading-5 text-muted-foreground">{tile.example}</span>
              </span>
            </label>
          );
        })}
      </div>
      {error ? (
        <p id={errorId} className="flex items-center gap-1.5 text-sm font-medium text-error-700">
          <CircleAlert className="size-4 shrink-0" aria-hidden /> {error}
        </p>
      ) : null}
    </fieldset>
  );
});
