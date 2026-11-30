"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { acceptInviteAction, type FormState } from "../../actions";
import { FormError } from "../../_components/form-bits";

export function InviteForm({ token, email }: { token: string; email: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(acceptInviteAction, {});
  const e = state.fieldErrors ?? {};
  return (
    <form
      action={action}
      noValidate
      className="flex flex-col gap-5 rounded-xl border border-border bg-surface p-5 shadow-sm sm:p-6"
    >
      <input type="hidden" name="token" value={token} />
      <FormError message={state.error} />
      <Field label="E-mail">
        <Input value={email} readOnly autoComplete="username" />
      </Field>
      <Field label="Jméno a příjmení" error={e.fullName}>
        <Input
          name="fullName"
          autoComplete="name"
          defaultValue={state.values?.fullName}
          required
          autoFocus
        />
      </Field>
      <Field label="Heslo" hint="Aspoň 10 znaků." error={e.password}>
        <Input name="password" type="password" autoComplete="new-password" required />
      </Field>
      <Field label="Heslo znovu" error={e.passwordAgain}>
        <Input name="passwordAgain" type="password" autoComplete="new-password" required />
      </Field>
      <Button type="submit" size="lg" block loading={pending}>
        Aktivovat účet
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        Dál: nastavení dvoufázového ověření
      </p>
    </form>
  );
}
