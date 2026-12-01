"use client";

import * as React from "react";
import { Honeypot } from "@/components/ui/honeypot";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { loginWithLinkAction, loginWithPasswordAction, type FormState } from "../actions";
import { FormError } from "../_components/form-bits";

export function LoginForms({ next }: { next: string }) {
  const [mode, setMode] = React.useState<"link" | "password">("link");
  const [linkState, linkAction, linkPending] = useActionState<FormState, FormData>(
    loginWithLinkAction,
    {},
  );
  const [pwState, pwAction, pwPending] = useActionState<FormState, FormData>(
    loginWithPasswordAction,
    {},
  );

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5 shadow-sm sm:p-6">
      {mode === "link" ? (
        <form action={linkAction} noValidate className="flex flex-col gap-5">
          <Honeypot />
          <input type="hidden" name="next" value={next} />
          <Field label="E-mail" error={linkState.fieldErrors?.email}>
            <Input
              name="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              defaultValue={linkState.values?.email}
              required
              autoFocus
            />
          </Field>
          <Button type="submit" size="lg" block loading={linkPending}>
            Poslat přihlašovací odkaz
          </Button>
        </form>
      ) : (
        <form action={pwAction} noValidate className="flex flex-col gap-5">
          <Honeypot />
          <input type="hidden" name="next" value={next} />
          <FormError message={pwState.error} />
          <Field label="E-mail" error={pwState.fieldErrors?.email}>
            <Input
              name="email"
              type="email"
              autoComplete="username"
              inputMode="email"
              defaultValue={pwState.values?.email}
              required
              autoFocus
            />
          </Field>
          <Field label="Heslo" error={pwState.fieldErrors?.password}>
            <Input name="password" type="password" autoComplete="current-password" required />
          </Field>
          <Button type="submit" size="lg" block loading={pwPending}>
            Přihlásit se
          </Button>
        </form>
      )}
      <Button
        type="button"
        variant="link"
        className="self-center"
        onClick={() => setMode(mode === "link" ? "password" : "link")}
      >
        {mode === "link" ? "Přihlásit se heslem" : "Poslat raději odkaz e-mailem"}
      </Button>
    </div>
  );
}
