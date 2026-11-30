"use client";

import * as React from "react";
import { useActionState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { inviteAction, type InviteState } from "../actions";

export function InviteForm({ organizations }: { organizations: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState<InviteState, FormData>(inviteAction, {});
  const [role, setRole] = React.useState("poradce");
  const e = state.fieldErrors ?? {};
  return (
    <form
      action={action}
      noValidate
      className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5 shadow-sm sm:p-6"
    >
      {state.link ? (
        <Alert tone="success" title={`Pozvánka pro ${state.email} je vytvořená`} announce="polite">
          Odkaz platí 7 dní. Pokud e-mailová služba není nastavená, pošlete ho ručně:
          <code className="mt-2 block rounded-md bg-surface p-2 font-mono text-xs break-all text-foreground">
            {state.link}
          </code>
        </Alert>
      ) : null}
      {state.error ? (
        <Alert tone="error" announce="assertive">
          {state.error}
        </Alert>
      ) : null}
      <Field label="E-mail" error={e.email}>
        <Input name="email" type="email" autoComplete="off" required />
      </Field>
      <Field label="Role">
        <NativeSelect
          name="role"
          value={role}
          onChange={(event) => setRole(event.target.value)}
          className="h-11 w-full rounded-md border border-input bg-surface px-3 text-base shadow-xs focus-visible:border-ring focus-visible:shadow-(--shadow-focus) focus-visible:outline-none"
        >
          <option value="poradce">Poradce</option>
          <option value="admin">Administrátor</option>
        </NativeSelect>
      </Field>
      {role === "poradce" ? (
        <Field label="Poradenská organizace" error={e.organizationId}>
          <NativeSelect
            name="organizationId"
            defaultValue={organizations[0]?.id}
            className="h-11 w-full rounded-md border border-input bg-surface px-3 text-base shadow-xs focus-visible:border-ring focus-visible:shadow-(--shadow-focus) focus-visible:outline-none"
          >
            {organizations.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
      ) : null}
      <Button type="submit" loading={pending} className="w-fit">
        Poslat pozvánku
      </Button>
    </form>
  );
}
