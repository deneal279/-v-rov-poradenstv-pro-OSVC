"use client";

import * as React from "react";
import { useActionState } from "react";
import { RotateCcw, Sparkles, TriangleAlert } from "lucide-react";
import { PLACEHOLDER_RE } from "@/lib/package/texts";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { saveTextsAction, type TextsState } from "../actions";

type Props = {
  companySummary: string;
  purposeText: string;
  draftCompanySummary: string;
  draftPurposeText: string;
  source: "ai" | "sablona";
  editable: boolean;
};

function TextField({
  name,
  label,
  hint,
  value,
  onChange,
  draft,
  error,
}: {
  name: string;
  label: string;
  hint: string;
  value: string;
  onChange: (v: string) => void;
  draft: string;
  error?: string;
}) {
  const placeholder = PLACEHOLDER_RE.test(value);
  return (
    <div className="flex flex-col gap-2">
      <Field label={label} hint={hint} error={error}>
        <Textarea
          name={name}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          rows={8}
          maxLength={3000}
        />
      </Field>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span className="nums">{value.length} / 3 000 znaků</span>
        {value !== draft ? (
          <button
            type="button"
            onClick={() => onChange(draft)}
            className="inline-flex items-center gap-1 font-semibold text-primary underline underline-offset-2"
          >
            <RotateCcw aria-hidden className="size-3.5" />
            Vrátit původní návrh
          </button>
        ) : null}
      </div>
      {placeholder ? (
        <p
          className="flex items-start gap-1.5 rounded-md bg-warning-50 p-2 text-sm text-warning-700"
          role="status"
        >
          <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          Doplňte místa v hranatých závorkách (nebo je smažte) – jinak balíček nevygenerujeme.
        </p>
      ) : null}
    </div>
  );
}

export function TextsForm(props: Props) {
  const [state, action, pending] = useActionState<TextsState, FormData>(saveTextsAction, {});
  const [company, setCompany] = React.useState(props.companySummary);
  const [purpose, setPurpose] = React.useState(props.purposeText);
  const hasPlaceholders = PLACEHOLDER_RE.test(company) || PLACEHOLDER_RE.test(purpose);
  return (
    <form action={action} className="flex flex-col gap-6">
      <p className="flex items-start gap-2 rounded-lg bg-primary-soft p-3 text-sm text-primary-soft-foreground">
        <Sparkles aria-hidden className="mt-0.5 size-4 shrink-0" />
        {props.source === "ai"
          ? "Návrh napsala AI jen z vašich údajů (registr, potvrzená čísla, zadání). Nic si nevymýšlí – co neví, nechala k doplnění. Zkontrolujte a upravte podle sebe."
          : "Návrh jsme sestavili z vašich údajů (registr, potvrzená čísla, zadání). Co nevíme, je k doplnění v hranatých závorkách. Upravte podle sebe."}
      </p>
      <TextField
        name="companySummary"
        label="Kdo jsme a co děláme"
        hint="3–5 vět: čím se zabýváte, jak dlouho, pro koho, kolik máte lidí."
        value={company}
        onChange={setCompany}
        draft={props.draftCompanySummary}
        error={state.fieldErrors?.companySummary}
      />
      <TextField
        name="purposeText"
        label="Na co úvěr použijeme"
        hint="3–5 vět: co pořídíte, proč a jak to firmě pomůže."
        value={purpose}
        onChange={setPurpose}
        draft={props.draftPurposeText}
        error={state.fieldErrors?.purposeText}
      />
      {state.error ? <Alert tone="error">{state.error}</Alert> : null}
      {state.saved ? <Alert tone="success">Uloženo.</Alert> : null}
      {props.editable ? (
        <div className="sticky bottom-0 z-20 -mx-4 flex flex-col gap-2 border-t border-border bg-background/95 px-4 py-4 backdrop-blur sm:static sm:mx-0 sm:flex-row sm:border-0 sm:bg-transparent sm:px-0 sm:backdrop-blur-none">
          <Button
            type="submit"
            name="intent"
            value="generovat"
            size="lg"
            disabled={pending || hasPlaceholders}
            aria-describedby="texty-napoveda"
            className="sm:flex-1"
          >
            {pending ? "Vytváříme balíček…" : "Uložit a vytvořit balíček"}
          </Button>
          <Button
            type="submit"
            name="intent"
            value="ulozit"
            size="lg"
            variant="secondary"
            disabled={pending}
          >
            Jen uložit
          </Button>
        </div>
      ) : (
        <Alert tone="info">Případ je předaný poradci, texty už nejde měnit.</Alert>
      )}
      <p id="texty-napoveda" className="-mt-3 text-sm text-muted-foreground">
        Balíček obsahuje titulní stranu, obsah, shrnutí firmy, účel, plán splácení, ukazatele, ESG a
        všechny zkontrolované dokumenty jako přílohy. Vytvoření trvá pár sekund.
      </p>
    </form>
  );
}
