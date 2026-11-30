"use client";

import * as React from "react";
import { useActionState } from "react";
import { LOAN_PURPOSES, purposeLabels, type LoanPurpose } from "@/lib/scoring/config";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { MoneyInput } from "@/components/ui/money-input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { savePurposeAction, type PurposeState } from "../../actions";

const MAX = 500;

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
      <Field label="Na co peníze potřebujete?" error={e.purpose}>
        <NativeSelect
          name="purpose"
          defaultValue={state.values?.purpose ?? defaults.purpose}
          required
        >
          <option value="" disabled>
            Vyberte účel
          </option>
          {LOAN_PURPOSES.map((p) => (
            <option key={p} value={p}>
              {purposeLabels[p]}
            </option>
          ))}
        </NativeSelect>
      </Field>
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
      <input type="hidden" name="amount" value={amount ?? ""} />
      <Button type="submit" size="lg" block loading={pending}>
        Pokračovat k podkladům
      </Button>
    </form>
  );
}
