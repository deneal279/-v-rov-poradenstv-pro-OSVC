"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { saveDraftAction, type DraftState } from "./actions";

export function DraftForm({ initialJson }: { initialJson: string }) {
  const [state, action, pending] = useActionState<DraftState, FormData>(saveDraftAction, {});
  return (
    <form action={action} className="flex flex-col gap-4">
      <Field
        label="Pravidla (JSON)"
        hint="Prahy, váhy (součet 100), doporučení produktů a zakázané výrazy. Před uložením je zkontrolujeme."
      >
        <Textarea
          name="config"
          defaultValue={state.json ?? initialJson}
          rows={22}
          spellCheck={false}
          className="font-mono text-xs leading-5"
        />
      </Field>
      <Field label="Poznámka ke změně" optional>
        <Input name="note" maxLength={500} placeholder="Např. přísnější DSCR podle garanta" />
      </Field>
      {state.error ? (
        <Alert tone="error" title="Pravidla nejsou platná">
          {state.error}
        </Alert>
      ) : null}
      {state.ok ? <Alert tone="success">{state.ok}</Alert> : null}
      <Button type="submit" disabled={pending} className="w-fit">
        Uložit jako koncept
      </Button>
    </form>
  );
}
