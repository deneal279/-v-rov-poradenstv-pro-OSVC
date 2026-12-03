"use client";

import { startTransition, useActionState } from "react";
import type { Provider } from "@/lib/advisor/providers";
import { docTypeLabels, DOC_TYPES } from "@/lib/documents/types";
import { purposeLabels } from "@/lib/scoring/config";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { saveProviderAction, type ProviderState } from "./actions";

const PRODUCTS: Array<[string, string]> = [
  ["investicni_uver", "Investiční úvěr"],
  ["provozni_uver", "Provozní úvěr"],
  ["kontokorent", "Kontokorent"],
  ["leasing", "Leasing"],
  ["faktoring", "Faktoring"],
  ["zaruka_nrb", "Úvěr se zárukou NRB"],
];

function Checks({
  legend,
  name,
  options,
  selected,
}: {
  legend: string;
  name: string;
  options: Array<[string, string]>;
  selected: string[];
}) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1 text-sm font-medium text-foreground">{legend}</legend>
      <div className="grid gap-1.5 sm:grid-cols-2">
        {options.map(([v, l]) => (
          <label key={v} className="flex items-center gap-2 text-sm text-foreground">
            <input
              type="checkbox"
              name={name}
              value={v}
              defaultChecked={selected.includes(v)}
              className="size-4"
            />
            {l}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function ProviderForm({ provider }: { provider: Provider | null }) {
  const [state, action, pending] = useActionState<ProviderState, FormData>(saveProviderAction, {});
  const e = state.fieldErrors ?? {};
  const n = (v: number | null) => (v === null ? "" : String(v));
  const dec = (v: number | null) => (v === null ? "" : String(v).replace(".", ","));
  return (
    <form
      // Ruční odeslání: React by po akci formulář vyprázdnil a při chybě by se ztratily vyplněné hodnoty.
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        startTransition(() => action(data));
      }}
      className="flex flex-col gap-4"
      key={provider?.id ?? "novy"}
    >
      <input type="hidden" name="id" value={provider?.id ?? ""} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Název" error={e.name}>
          <Input name="name" defaultValue={provider?.name ?? ""} maxLength={120} />
        </Field>
        <Field label="Typ">
          <NativeSelect name="kind" defaultValue={provider?.kind ?? "banka"}>
            <option value="banka">Banka</option>
            <option value="leasing">Leasingová společnost</option>
            <option value="faktoring">Faktoring</option>
            <option value="nebankovni">Nebankovní poskytovatel</option>
          </NativeSelect>
        </Field>
        <Field label="Minimální částka (Kč)" optional error={e.min_amount}>
          <Input
            name="min_amount"
            inputMode="decimal"
            defaultValue={n(provider?.min_amount ?? null)}
          />
        </Field>
        <Field label="Maximální částka (Kč)" optional error={e.max_amount}>
          <Input
            name="max_amount"
            inputMode="decimal"
            defaultValue={n(provider?.max_amount ?? null)}
          />
        </Field>
        <Field label="Max. splatnost (měsíce)" optional error={e.max_term_months}>
          <Input
            name="max_term_months"
            inputMode="numeric"
            defaultValue={n(provider?.max_term_months ?? null)}
          />
        </Field>
        <Field label="Min. délka podnikání (měsíce)" optional error={e.min_history_months}>
          <Input
            name="min_history_months"
            inputMode="numeric"
            defaultValue={n(provider?.min_history_months ?? null)}
          />
        </Field>
        <Field label="Min. skóre připravenosti" optional error={e.min_score}>
          <Input
            name="min_score"
            inputMode="numeric"
            defaultValue={n(provider?.min_score ?? null)}
          />
        </Field>
        <div className="flex flex-col justify-end gap-2">
          <label className="flex items-center gap-2 text-sm text-foreground">
            <input
              type="checkbox"
              name="allows_osvc"
              defaultChecked={provider?.allows_osvc ?? true}
              className="size-4"
            />
            Financuje OSVČ
          </label>
          <label className="flex items-center gap-2 text-sm text-foreground">
            <input
              type="checkbox"
              name="active"
              defaultChecked={provider?.active ?? true}
              className="size-4"
            />
            Aktivní (používat v návrzích)
          </label>
        </div>
      </div>
      <Checks
        legend="Produkty"
        name="products"
        options={PRODUCTS}
        selected={provider?.products ?? []}
      />
      <Checks
        legend="Účely"
        name="purposes"
        options={Object.entries(purposeLabels).filter(([k]) => k !== "osobni")}
        selected={provider?.purposes ?? []}
      />
      <Checks
        legend="Požadované dokumenty"
        name="required_docs"
        options={DOC_TYPES.filter((t) => t !== "ostatni").map((t) => [t, docTypeLabels[t]])}
        selected={provider?.required_docs ?? []}
      />
      <Field label="Poznámky pro poradce" optional hint="Interní – veřejnost je nikdy neuvidí.">
        <Textarea name="notes" defaultValue={provider?.notes ?? ""} rows={3} maxLength={4000} />
      </Field>
      <fieldset className="flex flex-col gap-4 rounded-lg border border-border p-4">
        <legend className="px-1 text-sm font-bold text-foreground">Veřejný přehled /banky</legend>
        <label className="flex items-center gap-2 text-sm text-foreground">
          <input
            type="checkbox"
            name="public_visible"
            defaultChecked={provider?.public_visible ?? false}
            className="size-4"
          />
          Zveřejnit v přehledu bank (jen aktivní poskytovatelé)
        </label>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Sazba od (% p. a.)" optional error={e.rate_from}>
            <Input
              name="rate_from"
              inputMode="decimal"
              defaultValue={dec(provider?.rate_from ?? null)}
            />
          </Field>
          <Field label="Sazba do (% p. a.)" optional error={e.rate_to}>
            <Input
              name="rate_to"
              inputMode="decimal"
              defaultValue={dec(provider?.rate_to ?? null)}
            />
          </Field>
          <Field label="Sazby ověřeny dne" optional error={e.rates_updated_on}>
            <Input
              name="rates_updated_on"
              type="date"
              defaultValue={provider?.rates_updated_on ?? ""}
            />
          </Field>
          <Field label="Vyřízení obvykle (dny)" optional error={e.processing_days}>
            <Input
              name="processing_days"
              inputMode="numeric"
              defaultValue={n(provider?.processing_days ?? null)}
            />
          </Field>
        </div>
        <Field
          label="Zkušenosti poradců (veřejné shrnutí)"
          optional
          error={e.public_summary}
          hint="Věcně a ověřitelně, bez slibů. Nejvýš 600 znaků."
        >
          <Textarea
            name="public_summary"
            defaultValue={provider?.public_summary ?? ""}
            rows={3}
            maxLength={600}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Co oceňujeme" optional error={e.pros} hint="Jeden bod na řádek, nejvýš 6.">
            <Textarea name="pros" defaultValue={(provider?.pros ?? []).join("\n")} rows={4} />
          </Field>
          <Field
            label="Na co si dát pozor"
            optional
            error={e.cons}
            hint="Jeden bod na řádek, nejvýš 6."
          >
            <Textarea name="cons" defaultValue={(provider?.cons ?? []).join("\n")} rows={4} />
          </Field>
        </div>
      </fieldset>
      {state.error ? <Alert tone="error">{state.error}</Alert> : null}
      {state.ok ? <Alert tone="success">{state.ok}</Alert> : null}
      <Button type="submit" disabled={pending} className="w-fit">
        {provider ? "Uložit změny" : "Přidat poskytovatele"}
      </Button>
    </form>
  );
}
