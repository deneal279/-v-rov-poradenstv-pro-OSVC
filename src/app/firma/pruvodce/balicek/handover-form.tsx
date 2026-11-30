"use client";

import { useActionState } from "react";
import { Send } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { CheckboxField } from "@/components/ui/checkbox";
import { handoverAction, type HandoverState } from "./actions";

export function HandoverForm({
  consentTitle,
  consentBody,
  consentVersion,
}: {
  consentTitle: string;
  consentBody: string;
  consentVersion: number;
}) {
  const [state, action, pending] = useActionState<HandoverState, FormData>(handoverAction, {});
  return (
    <form action={action} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-4">
        <CheckboxField
          name="souhlas"
          value="ano"
          required
          label={`${consentTitle} (verze ${consentVersion})`}
        />
        <details className="pl-8 text-sm text-neutral-700">
          <summary className="w-fit cursor-pointer font-medium text-primary underline underline-offset-2">
            Celé znění souhlasu
          </summary>
          <p className="mt-2 whitespace-pre-line">{consentBody}</p>
        </details>
      </div>
      {state.error ? <Alert tone="error">{state.error}</Alert> : null}
      <Button type="submit" size="lg" disabled={pending}>
        <Send aria-hidden />
        Chci nabídky od bank – předat poradci
      </Button>
      <p className="text-sm text-muted-foreground">
        Poradce uvidí výsledek, balíček a dokumenty. Ozve se vám, obvykle do 2 pracovních dnů.
        Služba je pro vás zdarma.
      </p>
    </form>
  );
}
