"use client";

import * as React from "react";
import { Controller, useForm, useWatch, type Resolver } from "react-hook-form";
import { track } from "@/lib/analytics";
import { calculateReadiness } from "@/lib/scoring/calculator";
import { LOAN_PURPOSES, purposeLabels, type LoanPurpose } from "@/lib/scoring/config";
import type { CalculatorInput } from "@/lib/scoring/schema";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { IcoInput } from "@/components/ui/ico-input";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { MoneyInput } from "@/components/ui/money-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import dynamic from "next/dynamic";

// Výsledek se načte až po odeslání – menší hydratace kalkulačky (TBT/INP).
const loadResultView = () => import("./calculator-result");
const CalculatorResultView = dynamic(() => loadResultView().then((m) => m.CalculatorResultView), {
  loading: () => <div className="h-96 animate-pulse rounded-2xl bg-surface-muted" aria-hidden />,
});

type FormValues = {
  ico: string;
  turnover: number | null;
  profit: number | null;
  monthlyPayments: number | null;
  purpose: LoanPurpose | "";
};

const defaultValues: FormValues = {
  ico: "",
  turnover: null,
  profit: null,
  monthlyPayments: null,
  purpose: "",
};

export const CALCULATOR_STORAGE_KEY = "kalkulacka-vstupy";

// Validace (Zod, ~100 kB) se načítá až při první interakci, ne při hydrataci stránky (TBT/INP).
type Validation = {
  schema: (typeof import("@/lib/scoring/schema"))["calculatorInputSchema"];
  resolver: Resolver<FormValues, unknown, CalculatorInput>;
};
let validationPromise: Promise<Validation> | null = null;
function loadValidation() {
  validationPromise ??= Promise.all([
    import("@/lib/scoring/schema"),
    import("@hookform/resolvers/zod"),
  ]).then(([{ calculatorInputSchema }, { zodResolver }]) => ({
    schema: calculatorInputSchema,
    resolver: zodResolver(calculatorInputSchema) as unknown as Resolver<
      FormValues,
      unknown,
      CalculatorInput
    >,
  }));
  return validationPromise;
}

const lazyResolver: Resolver<FormValues, unknown, CalculatorInput> = async (
  values,
  context,
  options,
) => (await loadValidation()).resolver(values, context, options);

export function Calculator() {
  const form = useForm<FormValues, unknown, CalculatorInput>({
    // Formulář pracuje s prázdnými hodnotami (null), schéma vrací čistý vstup výpočtu.
    resolver: lazyResolver,
    defaultValues,
    mode: "onTouched",
  });
  const { control, handleSubmit, formState } = form;
  const [submitted, setSubmitted] = React.useState(false);
  const startedRef = React.useRef(false);
  const resultRef = React.useRef<HTMLHeadingElement | null>(null);
  const pendingFocusRef = React.useRef(false);
  // Výsledek se načítá líně: fokus a posun proběhnou, až se nadpis výsledku skutečně vykreslí.
  const focusResult = React.useCallback((node: HTMLHeadingElement | null) => {
    if (!node || !pendingFocusRef.current) return;
    pendingFocusRef.current = false;
    node.scrollIntoView({ behavior: "smooth", block: "start" });
    node.focus({ preventScroll: true });
  }, []);
  const setResultRef = React.useCallback(
    (node: HTMLHeadingElement | null) => {
      resultRef.current = node;
      focusResult(node);
    },
    [focusResult],
  );

  // Po prvním odeslání se výsledek přepočítává okamžitě s každou platnou změnou.
  const values = useWatch({ control });
  const [schema, setSchema] = React.useState<Validation["schema"] | null>(null);
  const parsed = React.useMemo(() => schema?.safeParse(values) ?? null, [schema, values]);
  const [lastInput, setLastInput] = React.useState<CalculatorInput | null>(null);
  const input = submitted && parsed?.success ? parsed.data : lastInput;
  const result = React.useMemo(() => (input ? calculateReadiness(input) : null), [input]);

  function markStarted() {
    if (startedRef.current) return;
    startedRef.current = true;
    track("calculator_started");
    // Přednačtení validace a výsledku, ať je vše po odeslání hned.
    void loadValidation().then((v) => setSchema(() => v.schema));
    void loadResultView();
  }

  function onValid(data: CalculatorInput) {
    markStarted();
    const computed = calculateReadiness(data);
    setLastInput(data);
    setSubmitted(true);
    // Anonymní krok trychtýře (bez cookies a údajů z formuláře).
    void fetch("/api/udalosti", {
      method: "POST",
      keepalive: true,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ event: "calculator_completed" }),
    }).catch(() => undefined);
    track("calculator_completed", {
      purpose: data.purpose,
      ...(computed.kind === "estimate"
        ? { level: computed.level, feasible: computed.feasible }
        : { outcome: "spotrebitelsky_ucel" }),
    });
    pendingFocusRef.current = true;
    requestAnimationFrame(() => focusResult(resultRef.current));
  }

  function handleSignupClick() {
    try {
      if (input) sessionStorage.setItem(CALCULATOR_STORAGE_KEY, JSON.stringify(input));
    } catch {
      // Úložiště nemusí být dostupné (anonymní režim) – nevadí, údaje se jen nepředvyplní.
    }
    track("signup_started", { source: "kalkulacka" });
  }

  const errors = formState.errors;

  return (
    <div className="flex flex-col gap-10">
      {/* Pole záměrně nemají atribut name: kdyby se formulář odeslal před hydratací,
          údaje se nedostanou do URL ani do logů serveru. */}
      <form
        noValidate
        onSubmit={(event) => void handleSubmit(onValid)(event)}
        onFocusCapture={markStarted}
        aria-label="Kalkulačka úvěru"
        className="flex flex-col gap-6 rounded-xl border border-border bg-surface p-5 shadow-sm sm:p-8"
      >
        <Controller
          control={control}
          name="turnover"
          render={({ field }) => (
            <Field
              label="Roční obrat"
              hint="Tržby za poslední uzavřený rok."
              error={errors.turnover?.message}
            >
              <MoneyInput
                value={field.value}
                onValueChange={field.onChange}
                onBlur={field.onBlur}
                ref={field.ref}
              />
            </Field>
          )}
        />

        <Controller
          control={control}
          name="profit"
          render={({ field }) => (
            <Field
              label="Zisk nebo základ daně"
              hint="Za stejný rok. Pokud jste byli ve ztrátě, zadejte 0."
              error={errors.profit?.message}
              labelAddon={
                <InfoTooltip term="Zisk nebo základ daně">
                  <span className="block">
                    <strong>S.r.o.:</strong> výsledek hospodaření před zdaněním z výkazu zisku a
                    ztráty.
                  </span>
                  <span className="mt-1 block">
                    <strong>OSVČ:</strong> dílčí základ daně z podnikání z daňového přiznání.
                  </span>
                  <span className="mt-1 block">
                    <strong>Paušální daň:</strong> příjmy minus odhad skutečných výdajů.
                  </span>
                </InfoTooltip>
              }
            >
              <MoneyInput
                value={field.value}
                onValueChange={field.onChange}
                onBlur={field.onBlur}
                ref={field.ref}
              />
            </Field>
          )}
        />

        <Controller
          control={control}
          name="monthlyPayments"
          render={({ field }) => (
            <Field
              label="Současné měsíční splátky"
              hint="Všechny úvěry a leasingy firmy. U OSVČ i osobní (hypotéka, karty). Když nesplácíte nic, zadejte 0."
              error={errors.monthlyPayments?.message}
            >
              <MoneyInput
                value={field.value}
                onValueChange={field.onChange}
                onBlur={field.onBlur}
                ref={field.ref}
              />
            </Field>
          )}
        />

        <Controller
          control={control}
          name="purpose"
          render={({ field }) => (
            <Field label="Na co peníze potřebujete?" error={errors.purpose?.message}>
              <Select
                value={field.value || undefined}
                onValueChange={(value) => {
                  field.onChange(value);
                  field.onBlur();
                }}
              >
                <SelectTrigger ref={field.ref} onBlur={field.onBlur}>
                  <SelectValue placeholder="Vyberte účel úvěru" />
                </SelectTrigger>
                <SelectContent>
                  {LOAN_PURPOSES.map((purpose) => (
                    <SelectItem key={purpose} value={purpose}>
                      {purposeLabels[purpose]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          )}
        />

        <Controller
          control={control}
          name="ico"
          render={({ field }) => (
            <Field
              label="IČO"
              optional
              hint="Nemusíte vyplňovat. Pomůže nám při přípravě podkladů."
              error={errors.ico?.message}
            >
              <IcoInput
                value={field.value}
                onValueChange={field.onChange}
                onBlur={field.onBlur}
                ref={field.ref}
              />
            </Field>
          )}
        />

        <div className="flex flex-col gap-3 pt-2">
          <Button type="submit" size="lg" block>
            {submitted ? "Přepočítat" : "Zobrazit výsledek"}
          </Button>
          <p className="text-center text-sm text-muted-foreground">
            Počítá se přímo ve vašem prohlížeči. Zadaná čísla nikam neukládáme ani neodesíláme.
          </p>
        </div>
      </form>

      {result ? (
        <CalculatorResultView
          ref={setResultRef}
          result={result}
          onSignupClick={handleSignupClick}
        />
      ) : null}
    </div>
  );
}
