"use client";

import * as React from "react";
import { useActionState } from "react";
import { Building2, CircleCheck, TriangleAlert } from "lucide-react";
import { formatDate } from "@/lib/format";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { IcoInput } from "@/components/ui/ico-input";
import { SourceBadge } from "@/components/ui/source-badge";
import {
  confirmCompanyAction,
  lookupIcoAction,
  type ConfirmState,
  type LookupState,
} from "../../actions";

const CALCULATOR_STORAGE_KEY = "kalkulacka-vstupy";

const subscribeNoop = () => () => {};
function readSavedCalculator() {
  try {
    return sessionStorage.getItem(CALCULATOR_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function IcoStep({ demo }: { demo: boolean }) {
  const [lookup, lookupAction, looking] = useActionState<LookupState, FormData>(
    lookupIcoAction,
    {},
  );
  const [confirm, confirmAction, confirming] = useActionState<ConfirmState, FormData>(
    confirmCompanyAction,
    {},
  );
  // Údaje z kalkulačky (sessionStorage) – čteme bez efektu, na serveru je hodnota null.
  const saved = React.useSyncExternalStore(subscribeNoop, readSavedCalculator, () => null);
  const savedIco = React.useMemo(() => {
    try {
      return saved ? ((JSON.parse(saved) as { ico?: string }).ico ?? null) : null;
    } catch {
      return null;
    }
  }, [saved]);
  const [icoInput, setIco] = React.useState<string | null>(null);
  const ico = icoInput ?? savedIco ?? "";
  const calculatorInput = saved ?? "";

  const company = lookup.company && lookup.ico === ico ? lookup.company : null;

  return (
    <div className="flex flex-col gap-6">
      <form
        action={lookupAction}
        noValidate
        className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5 shadow-sm sm:p-6"
      >
        <Field
          label="IČO vaší firmy"
          hint={
            demo
              ? "Demo: zkuste 25596641, 45274649 nebo 11111127 (firma v insolvenci)."
              : "Najdete ho na faktuře nebo v obchodním rejstříku."
          }
          error={!company ? lookup.error : undefined}
        >
          <IcoInput name="ico" value={ico} onValueChange={setIco} autoFocus />
        </Field>
        <Button
          type="submit"
          size="lg"
          block={!company}
          variant={company ? "secondary" : "primary"}
          loading={looking}
        >
          Načíst údaje
        </Button>
      </form>

      {company ? (
        <Card className="flex flex-col gap-5 p-5 sm:p-6" aria-live="polite">
          <div className="flex items-start gap-4">
            <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary">
              <Building2 aria-hidden className="size-5" />
            </span>
            <div className="flex min-w-0 flex-col gap-1">
              <h2 className="text-xl font-bold tracking-heading text-foreground">{company.name}</h2>
              <p className="text-sm text-muted-foreground nums">IČO {company.ico}</p>
            </div>
          </div>
          <dl className="grid gap-x-6 gap-y-2 text-[0.9375rem] sm:grid-cols-[10rem_1fr]">
            <dt className="text-muted-foreground">Právní forma</dt>
            <dd className="text-foreground">{company.legalForm}</dd>
            <dt className="text-muted-foreground">Sídlo</dt>
            <dd className="text-foreground">{company.address}</dd>
            {company.foundedOn ? (
              <>
                <dt className="text-muted-foreground">Vznik</dt>
                <dd className="text-foreground">{formatDate(company.foundedOn)}</dd>
              </>
            ) : null}
            {company.statutory.length ? (
              <>
                <dt className="text-muted-foreground">Statutární orgán</dt>
                <dd className="text-foreground">{company.statutory.join(", ")}</dd>
              </>
            ) : null}
          </dl>
          <div className="flex flex-wrap gap-2">
            {company.flags.insolvence ? (
              <Badge tone="error">
                <TriangleAlert aria-hidden /> Záznam v insolvenčním rejstříku
              </Badge>
            ) : (
              <Badge tone="success">
                <CircleCheck aria-hidden /> Bez insolvence
              </Badge>
            )}
            {company.flags.nespolehlivy_platce_dph ? (
              <Badge tone="error">
                <TriangleAlert aria-hidden /> Nespolehlivý plátce DPH
              </Badge>
            ) : (
              <Badge tone="success">
                <CircleCheck aria-hidden /> Spolehlivý plátce DPH
              </Badge>
            )}
          </div>
          <SourceBadge
            source="registry"
            detail={
              company.source === "demo" ? "smyšlená demo data" : `ARES, ${formatDate(new Date())}`
            }
          />
          {company.flags.insolvence ? (
            <Alert tone="warning" title="Banky vidí insolvenci jako velké riziko">
              Pokračovat můžete. Poradce s vámi probere, jestli má žádost smysl.
            </Alert>
          ) : null}

          <form action={confirmAction} className="flex flex-col gap-4 border-t border-border pt-5">
            <input type="hidden" name="ico" value={company.ico} />
            <input type="hidden" name="calculatorInput" value={calculatorInput} />
            <label className="flex cursor-pointer items-start gap-3 text-[0.9375rem] leading-6 text-foreground">
              <input
                type="checkbox"
                name="authority"
                required
                className="mt-0.5 size-5 shrink-0 accent-[var(--color-primary)]"
              />
              Potvrzuji, že za tuto firmu smím jednat (jsem majitel, jednatel nebo k tomu mám
              pověření).
            </label>
            {confirm.error ? (
              <Alert tone="error" announce="assertive">
                {confirm.error}
              </Alert>
            ) : null}
            <Button type="submit" size="lg" block loading={confirming}>
              Údaje sedí, pokračovat
            </Button>
          </form>
        </Card>
      ) : null}
    </div>
  );
}
