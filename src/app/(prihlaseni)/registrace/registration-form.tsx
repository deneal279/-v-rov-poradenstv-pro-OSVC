"use client";

import * as React from "react";
import { Honeypot } from "@/components/ui/honeypot";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { registerAction, type FormState } from "../actions";
import { ConsentCheckbox } from "../_components/consent-checkbox";
import { FormError } from "../_components/form-bits";

type Version = { version: number; body: string };

export function RegistrationForm({
  processing,
  marketing,
}: {
  processing: Version;
  marketing: Version;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(registerAction, {});
  const [usePassword, setUsePassword] = React.useState(false);
  const e = state.fieldErrors ?? {};
  return (
    <form
      action={action}
      noValidate
      className="flex flex-col gap-5 rounded-xl border border-border bg-surface p-5 shadow-sm sm:p-6"
    >
      <Honeypot />
      <FormError message={state.error} />
      <Field label="E-mail" error={e.email}>
        <Input
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          defaultValue={state.values?.email}
          required
          autoFocus
        />
      </Field>
      <Field label="Jméno a příjmení" error={e.fullName}>
        <Input name="fullName" autoComplete="name" defaultValue={state.values?.fullName} required />
      </Field>
      <Field
        label="Telefon"
        optional
        hint="Jen pro poradce, až mu případ sami předáte."
        error={e.phone}
      >
        <Input
          name="phone"
          type="tel"
          autoComplete="tel"
          inputMode="tel"
          defaultValue={state.values?.phone}
        />
      </Field>

      <div className="flex flex-col gap-3">
        <label className="flex cursor-pointer items-center gap-3 text-[0.9375rem] text-foreground">
          {/* Stav přepínače posíláme skrytým polem – React 19 po odeslání formulář resetuje. */}
          <input type="hidden" name="usePassword" value={usePassword ? "on" : ""} />
          <input
            type="checkbox"
            checked={usePassword}
            onChange={(event) => setUsePassword(event.target.checked)}
            className="size-5 accent-[var(--color-primary)]"
          />
          Chci se přihlašovat heslem
        </label>
        {usePassword ? (
          <Field
            label="Heslo"
            hint="Aspoň 10 znaků. Bez hesla vám pošleme přihlašovací odkaz e-mailem."
            error={e.password}
          >
            <Input name="password" type="password" autoComplete="new-password" minLength={10} />
          </Field>
        ) : null}
      </div>

      <div className="flex flex-col gap-4 border-t border-border pt-5">
        <ConsentCheckbox
          name="consentProcessing"
          required
          label={<>Souhlasím se zpracováním osobních údajů a údajů o firmě</>}
          version={processing.version}
          body={processing.body}
          error={e.consentProcessing}
        />
        <ConsentCheckbox
          name="consentMarketing"
          label={<>Chci dostávat tipy, jak zlepšit šanci na úvěr (nepovinné)</>}
          version={marketing.version}
          body={marketing.body}
        />
      </div>

      <Button type="submit" size="lg" block loading={pending}>
        {usePassword ? "Vytvořit účet" : "Pokračovat"}
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        {usePassword
          ? "Hned pokračujete zadáním IČO."
          : "Pošleme vám odkaz. Kliknete a jste rovnou u zadání IČO."}
      </p>
    </form>
  );
}
