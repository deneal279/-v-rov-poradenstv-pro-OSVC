"use client";

import * as React from "react";
import { useActionState } from "react";
import type { LoanPurpose } from "@/lib/scoring/config";
import { PurposeTiles } from "@/components/app/purpose-tiles";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { MoneyInput } from "@/components/ui/money-input";
import { Textarea } from "@/components/ui/textarea";
import { savePurposeAction, type PurposeState } from "../../actions";

const MAX = 500;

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
      <PurposeTiles
        name="purpose"
        error={e.purpose}
        defaultValue={(state.values?.purpose as LoanPurpose | undefined) ?? defaults.purpose}
      />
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
