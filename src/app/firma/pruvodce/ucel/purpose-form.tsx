"use client";

import * as React from "react";
import { useActionState } from "react";
import {
  Building2,
  Car,
  CircleAlert,
  Factory,
  HelpCircle,
  RefreshCw,
  Store,
  type LucideIcon,
} from "lucide-react";
import { LOAN_PURPOSES, purposeLabels, type LoanPurpose } from "@/lib/scoring/config";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { MoneyInput } from "@/components/ui/money-input";
import { Textarea } from "@/components/ui/textarea";
import { savePurposeAction, type PurposeState } from "../../actions";

const MAX = 500;

/** Dlaždice účelu: ikona + krátký název + příklad (celý popis je v purposeLabels). */
const PURPOSE_TILES: Partial<
  Record<LoanPurpose, { icon: LucideIcon; title: string; example: string }>
> = {
  provoz: { icon: Store, title: "Provoz firmy", example: "zásoby, mzdy, zakázky" },
  stroje: { icon: Factory, title: "Stroje a technologie", example: "výroba, IT, vybavení" },
  vozidla: { icon: Car, title: "Firemní vozidla", example: "dodávka, užitkové auto" },
  nemovitost: { icon: Building2, title: "Nemovitost", example: "provozovna, sklad, dílna" },
  refinancovani: { icon: RefreshCw, title: "Refinancování", example: "levnější stávající úvěr" },
  jine: { icon: HelpCircle, title: "Něco jiného", example: "popíšete níže" },
};

/** Rychlá volba částky – jen předvyplní pole, uživatel ji může libovolně upravit. */
const AMOUNT_CHIPS = [200_000, 500_000, 1_000_000, 3_000_000];

export function PurposeForm({
  defaults,
}: {
  defaults: { purpose: LoanPurpose | ""; description: string; amount: number | null };
}) {
  const [state, action, pending] = useActionState<PurposeState, FormData>(savePurposeAction, {});
  const [amount, setAmount] = React.useState<number | null>(
    state.values?.amount ? Number(state.values.amount) : defaults.amount,
  );
  const [description, setDescription] = React.useState(
    state.values?.description ?? defaults.description,
  );
  const e = state.fieldErrors ?? {};
  return (
    <form
      action={action}
      noValidate
      className="flex flex-col gap-5 rounded-xl border border-border bg-surface p-5 shadow-sm sm:p-6"
    >
      <fieldset
        aria-describedby={e.purpose ? "purpose-error" : undefined}
        className="flex flex-col gap-3"
      >
        <legend className="mb-3 text-[0.9375rem] font-semibold text-foreground">
          Na co peníze potřebujete?
        </legend>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {LOAN_PURPOSES.map((p) => {
            const tile = PURPOSE_TILES[p];
            if (!tile) return null;
            const Icon = tile.icon;
            return (
              <label
                key={p}
                className={cn(
                  "group relative flex cursor-pointer flex-col gap-2 rounded-lg border-2 border-border bg-surface p-3.5 transition-[border-color,background-color,box-shadow] duration-200",
                  "hover:border-petrol-300 has-checked:border-primary has-checked:bg-petrol-50 has-checked:shadow-sm",
                  "has-focus-visible:ring-4 has-focus-visible:ring-petrol-200",
                )}
              >
                <input
                  type="radio"
                  name="purpose"
                  value={p}
                  defaultChecked={(state.values?.purpose ?? defaults.purpose) === p}
                  required
                  className="sr-only"
                  aria-label={purposeLabels[p]}
                />
                <span className="grid size-10 place-items-center rounded-md bg-petrol-50 text-primary transition-colors group-has-checked:bg-primary group-has-checked:text-primary-foreground">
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
        {e.purpose ? (
          <p
            id="purpose-error"
            className="flex items-center gap-1.5 text-sm font-medium text-error-700"
          >
            <CircleAlert className="size-4 shrink-0" aria-hidden /> {e.purpose}
          </p>
        ) : null}
      </fieldset>
      <Field
        label="Popište to jednou dvěma větami"
        hint="Například: „Nový CNC stroj, zvýší kapacitu výroby o třetinu.“"
        error={e.description}
      >
        <Textarea
          name="description"
          rows={3}
          maxLength={MAX}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </Field>
      <p className="-mt-3 text-right text-xs text-muted-foreground" aria-live="polite">
        {description.length} / {MAX}
      </p>
      <Field
        label="Kolik potřebujete?"
        hint="Stačí odhad, s poradcem ho můžete upravit."
        error={e.amount}
      >
        <MoneyInput value={amount} onValueChange={setAmount} />
      </Field>
      <div className="-mt-2 flex flex-wrap gap-2" role="group" aria-label="Rychlá volba částky">
        {AMOUNT_CHIPS.map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={amount === value}
            onClick={() => setAmount(value)}
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-sm font-semibold nums transition-colors",
              amount === value
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-surface text-neutral-700 hover:border-petrol-300 hover:bg-petrol-50",
            )}
          >
            {formatNumber(value)} Kč
          </button>
        ))}
      </div>
      <input type="hidden" name="amount" value={amount ?? ""} />
      <Button type="submit" size="lg" block loading={pending}>
        Pokračovat k podkladům
      </Button>
    </form>
  );
}
