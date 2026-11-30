"use client";

import * as React from "react";
import { Controller, useForm, useWatch, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { track } from "@/lib/analytics";
import {
  calculateReadiness,
  calculatorInputSchema,
  LOAN_PURPOSES,
  purposeLabels,
  type CalculatorInput,
  type LoanPurpose,
} from "@/lib/scoring";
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
import { CalculatorResultView } from "./calculator-result";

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

export function Calculator() {
  const form = useForm<FormValues, unknown, CalculatorInput>({
    // Formulář pracuje s prázdnými hodnotami (null), schéma vrací čistý vstup výpočtu.
    resolver: zodResolver(calculatorInputSchema) as unknown as Resolver<
      FormValues,
      unknown,
      CalculatorInput
    >,
    defaultValues,
    mode: "onTouched",
  });
  const { control, handleSubmit, formState } = form;
  const [submitted, setSubmitted] = React.useState(false);
  const startedRef = React.useRef(false);
  const resultRef = React.useRef<HTMLHeadingElement>(null);

  // Po prvním odeslání se výsledek přepočítává okamžitě s každou platnou změnou.
  const values = useWatch({ control });
  const parsed = React.useMemo(() => calculatorInputSchema.safeParse(values), [values]);
  const [lastInput, setLastInput] = React.useState<CalculatorInput | null>(null);
  const input = submitted && parsed.success ? parsed.data : lastInput;
  const result = React.useMemo(() => (input ? calculateReadiness(input) : null), [input]);

  function markStarted() {
    if (startedRef.current) return;
    startedRef.current = true;
    track("calculator_started");
  }

  function onValid(data: CalculatorInput) {
    const computed = calculateReadiness(data);
    setLastInput(data);
    setSubmitted(true);
    track("calculator_completed", {
      purpose: data.purpose,
      ...(computed.kind === "estimate"
        ? { level: computed.level, feasible: computed.feasible }
        : { outcome: "spotrebitelsky_ucel" }),
    });
    requestAnimationFrame(() => {
      resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      resultRef.current?.focus({ preventScroll: true });
    });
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
            Počítá se přímo ve vašem prohlížeči. Nic neukládáme ani neodesíláme.
          </p>
        </div>
      </form>

      {result ? (
        <CalculatorResultView ref={resultRef} result={result} onSignupClick={handleSignupClick} />
      ) : null}
    </div>
  );
}
