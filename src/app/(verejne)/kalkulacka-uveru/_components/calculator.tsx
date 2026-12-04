"use client";

import * as React from "react";
import { Controller, useForm, useWatch, type Resolver } from "react-hook-form";
import { track } from "@/lib/analytics";
import { calculateReadiness } from "@/lib/scoring/calculator";
import {
  defaultCalculatorConfig,
  osvcModeLabels,
  OSVC_MODES,
  type Collateral,
  type LoanPurpose,
  type OsvcMode,
} from "@/lib/scoring/config";
import type { CalculatorInput } from "@/lib/scoring/schema";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { IcoInput } from "@/components/ui/ico-input";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { MoneyInput } from "@/components/ui/money-input";
import { Input } from "@/components/ui/input";
import { ChoiceChips } from "@/components/ui/choice-chips";
import { PurposeTiles } from "@/components/app/purpose-tiles";
import { foundedYearOf, type PublicCompany } from "@/lib/registry/public-company";
import { AresLookup } from "./ares-lookup";
import { ChevronDown, SlidersHorizontal } from "lucide-react";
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
  refine: {
    foundedYear: number | null;
    depreciation: number | null;
    osvcMode: OsvcMode | "";
    ownFunds: number | null;
    collateral: Collateral | "";
    previousTurnover: number | null;
  };
};

const defaultValues: FormValues = {
  ico: "",
  turnover: null,
  profit: null,
  monthlyPayments: null,
  purpose: "",
  refine: {
    foundedYear: null,
    depreciation: null,
    osvcMode: "",
    ownFunds: null,
    collateral: "",
    previousTurnover: null,
  },
};

const OWN_FUNDS_PURPOSES: ReadonlyArray<string> =
  defaultCalculatorConfig.refinement.ownFundsPurposes;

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
  const { control, handleSubmit, formState, setValue, getValues } = form;
  const refineRef = React.useRef<HTMLDetailsElement>(null);
  const [aresCompany, setAresCompany] = React.useState<PublicCompany | null>(null);

  /** Údaje z ARES: doplní rok zahájení (jen když ho uživatel nezadal); OSVČ otevře zpřesnění. */
  const applyAres = React.useCallback(
    (company: PublicCompany) => {
      setAresCompany(company);
      const year = foundedYearOf(company);
      if (year !== null && !getValues("refine.foundedYear"))
        setValue("refine.foundedYear", year, { shouldDirty: true, shouldValidate: true });
      if (company.isOsvc && refineRef.current) refineRef.current.open = true;
    },
    [getValues, setValue],
  );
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
          name="ico"
          render={({ field }) => (
            <div className="flex flex-col gap-3 border-b border-border pb-6">
              <Field
                label="IČO"
                optional
                hint="Nemusíte vyplňovat. Z ARES doplníme název, formu podnikání a rok založení."
                error={errors.ico?.message}
              >
                <IcoInput
                  value={field.value}
                  onValueChange={field.onChange}
                  onBlur={field.onBlur}
                  ref={field.ref}
                />
              </Field>
              <AresLookup ico={field.value} onLoaded={applyAres} />
            </div>
          )}
        />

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
            <PurposeTiles
              ref={field.ref}
              name="kalkulacka-ucel"
              includePersonal
              value={field.value}
              onChange={(value) => {
                field.onChange(value);
                field.onBlur();
              }}
              error={errors.purpose?.message}
            />
          )}
        />

        <RefineSection
          ref={refineRef}
          control={control}
          errors={errors}
          purpose={values.purpose ?? ""}
          aresIsOsvc={Boolean(aresCompany?.isOsvc && aresCompany.ico === values.ico)}
        />

        <div className="flex flex-col gap-3 pt-2">
          <Button type="submit" size="lg" block>
            {submitted ? "Přepočítat" : "Zobrazit výsledek"}
          </Button>
          <p className="text-center text-sm text-muted-foreground">
            Počítá se přímo ve vašem prohlížeči. Zadaná čísla nikam neukládáme ani neodesíláme. IČO
            pošleme jen do veřejného registru ARES, když kliknete na „Načíst údaje z ARES“.
          </p>
        </div>
      </form>

      {result && input ? (
        <CalculatorResultView
          ref={setResultRef}
          result={result}
          input={input}
          aresIsOsvc={aresCompany && aresCompany.ico === input.ico ? aresCompany.isOsvc : null}
          onSignupClick={handleSignupClick}
        />
      ) : null}
    </div>
  );
}

const currentYear = new Date().getFullYear();

/**
 * Nepovinná zpřesnění: nic z toho není potřeba, ale každé pole přiblíží výsledek tomu, jak počítá
 * banka. Sekce je sbalená, aby základní výpočet zůstal na minutu.
 */
function RefineSection({
  ref,
  control,
  errors,
  purpose,
  aresIsOsvc = false,
}: {
  ref?: React.Ref<HTMLDetailsElement>;
  /** ARES potvrdil OSVČ – volba „Nejsem OSVČ“ by si odporovala. */
  aresIsOsvc?: boolean;
  control: ReturnType<typeof useForm<FormValues, unknown, CalculatorInput>>["control"];
  errors: ReturnType<typeof useForm<FormValues, unknown, CalculatorInput>>["formState"]["errors"];
  purpose: string;
}) {
  const refineValues = useWatch({ control, name: "refine" });
  const filled = Object.values(refineValues ?? {}).filter(
    (v) => v !== null && v !== undefined && v !== "",
  ).length;
  const e = errors.refine ?? {};
  return (
    <details
      ref={ref}
      className="group rounded-lg border border-border bg-surface-muted/60 open:bg-surface [&_summary::-webkit-details-marker]:hidden"
    >
      <summary className="flex cursor-pointer list-none items-center gap-3 rounded-lg px-4 py-3.5">
        <span className="grid size-9 shrink-0 place-items-center rounded-md bg-petrol-50 text-primary">
          <SlidersHorizontal aria-hidden className="size-4.5" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-semibold text-foreground">
            Zpřesnit výpočet <span className="font-normal text-muted-foreground">(nepovinné)</span>
          </span>
          <span className="text-sm text-muted-foreground">
            {filled
              ? `Vyplněno ${filled} z 6 – výsledek je přesnější`
              : "Odpisy, délka podnikání, vlastní zdroje… počítáme pak víc jako banka"}
          </span>
        </span>
        <ChevronDown
          aria-hidden
          className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
        />
      </summary>
      <div className="flex flex-col gap-6 border-t border-border px-4 pt-5 pb-5 sm:px-5">
        <Controller
          control={control}
          name="refine.foundedYear"
          render={({ field }) => (
            <Field
              label="Rok, kdy jste začali podnikat"
              optional
              hint="Banky obvykle chtějí aspoň jeden uzavřený rok podnikání."
              error={e.foundedYear?.message}
            >
              <Input
                ref={field.ref}
                inputMode="numeric"
                autoComplete="off"
                maxLength={4}
                placeholder={`např. ${currentYear - 6}`}
                value={field.value ?? ""}
                onChange={(event) => {
                  const digits = event.target.value.replace(/\D/g, "").slice(0, 4);
                  field.onChange(digits ? Number(digits) : null);
                }}
                onBlur={field.onBlur}
                className="max-w-40 nums"
              />
            </Field>
          )}
        />

        <Controller
          control={control}
          name="refine.depreciation"
          render={({ field }) => (
            <Field
              label="Odpisy za stejný rok"
              optional
              hint="Najdete ve výkazu zisku a ztráty nebo v přiznání. Banka je k zisku přičítá."
              error={e.depreciation?.message}
              labelAddon={
                <InfoTooltip term="Odpisy">
                  Odpisy rozpouštějí cenu strojů, aut nebo budov do nákladů na několik let. Snižují
                  zisk, ale nejsou to peníze, které v daném roce z firmy odešly – proto s nimi banka
                  počítá jako s penězi na splátky.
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
          name="refine.osvcMode"
          render={({ field }) => (
            <ChoiceChips<OsvcMode>
              name="kalkulacka-osvc"
              legend="Jste OSVČ? Jak danit?"
              hint="Banka podle toho čte zisk z přiznání."
              options={[
                { value: "", label: aresIsOsvc ? "Zatím nevybráno" : "Nejsem OSVČ" },
                ...OSVC_MODES.map((mode) => ({ value: mode, label: osvcModeLabels[mode] })),
              ]}
              value={field.value}
              onChange={field.onChange}
            />
          )}
        />

        {OWN_FUNDS_PURPOSES.includes(purpose) ? (
          <Controller
            control={control}
            name="refine.ownFunds"
            render={({ field }) => (
              <Field
                label="Kolik do investice dáte z vlastního"
                optional
                hint="Peníze na účtu nebo vklad společníků. U investic je banka obvykle chce vidět."
                error={e.ownFunds?.message}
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
        ) : null}

        <Controller
          control={control}
          name="refine.collateral"
          render={({ field }) => (
            <ChoiceChips<Collateral>
              name="kalkulacka-zajisteni"
              legend="Můžete úvěr zajistit nemovitostí?"
              hint="Například provozovnou nebo pozemkem. Zajištění zvyšuje částku, kterou banka půjčí."
              options={[
                { value: "nemovitost", label: "Ano" },
                { value: "zadne", label: "Ne" },
              ]}
              value={field.value}
              onChange={field.onChange}
            />
          )}
        />

        <Controller
          control={control}
          name="refine.previousTurnover"
          render={({ field }) => (
            <Field
              label="Obrat za předchozí rok"
              optional
              hint="Rok před tím, který jste zadali nahoře. Banka sleduje, jestli firma roste."
              error={e.previousTurnover?.message}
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
      </div>
    </details>
  );
}
