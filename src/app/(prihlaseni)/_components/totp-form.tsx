"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { verifyTotpAction, type FormState } from "../actions";

export function TotpForm({
  next,
  factorId,
  submitLabel = "Ověřit",
}: {
  next: string;
  factorId?: string;
  submitLabel?: string;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(verifyTotpAction, {});
  return (
    <form action={action} noValidate className="flex flex-col gap-5">
      <input type="hidden" name="next" value={next} />
      {factorId ? <input type="hidden" name="factorId" value={factorId} /> : null}
      <Field
        label="Kód z ověřovací aplikace"
        hint="6 číslic, mění se každých 30 sekund."
        error={state.fieldErrors?.code}
      >
        <Input
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="\d{3}\s?\d{3}"
          maxLength={7}
          className="text-center text-xl tracking-[0.4em] nums"
          required
          autoFocus
        />
      </Field>
      <Button type="submit" size="lg" block loading={pending}>
        {submitLabel}
      </Button>
    </form>
  );
}
