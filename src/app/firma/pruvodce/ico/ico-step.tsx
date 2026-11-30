"use client";

import * as React from "react";
import { useActionState } from "react";
import {
  Building2,
  CircleCheck,
  ExternalLink,
  FileText,
  Info,
  Pencil,
  TriangleAlert,
  Users,
} from "lucide-react";
import { formatDate } from "@/lib/format";
import type { CompanyProfile } from "@/server/registries/profile";
import type { CheckOutcome } from "@/server/registries/types";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { IcoInput } from "@/components/ui/ico-input";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";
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

const sourceDate = (outcome: CheckOutcome<unknown>) => formatDate(outcome.checkedAt);

/* ------------------------------------------------------------------ */

export function IcoStep({ demo }: { demo: boolean }) {
  const [lookup, lookupAction, looking] = useActionState<LookupState, FormData>(
    lookupIcoAction,
    {},
  );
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
  const profile = lookup.profile && lookup.ico === ico ? lookup.profile : null;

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
              ? "Demo: 25596641 (s.r.o.), 45274649 (a.s., nespolehlivý plátce DPH, výpadek ISIR), 11111127 (OSVČ v insolvenci), 00000019 (výpadek ARES)."
              : "8 číslic. Najdete ho na faktuře nebo v živnostenském listu."
          }
          error={!profile && !looking ? lookup.error : undefined}
        >
          <IcoInput name="ico" value={ico} onValueChange={setIco} autoFocus={!profile} />
        </Field>
        <Button
          type="submit"
          size="lg"
          block={!profile}
          variant={profile ? "secondary" : "primary"}
          loading={looking}
          loadingLabel="Hledáme firmu v registrech…"
        >
          {profile ? "Načíst znovu" : "Načíst údaje"}
        </Button>
      </form>

      {looking ? <LookupSkeleton /> : null}
      {!looking && profile ? (
        <ProfileReview
          key={profile.ico + profile.ares.checkedAt}
          profile={profile}
          calculatorInput={saved ?? ""}
        />
      ) : null}
    </div>
  );
}

function LookupSkeleton() {
  return (
    <LoadingRegion
      label="Hledáme firmu v ARES, insolvenčním rejstříku a registru DPH…"
      className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5 sm:p-6"
    >
      <p className="text-sm font-medium text-muted-foreground" aria-hidden>
        Hledáme v ARES, insolvenčním rejstříku a registru DPH…
      </p>
      <Skeleton className="h-7 w-2/3" />
      <Skeleton className="h-4 w-1/3" />
      <div className="flex flex-col gap-3 pt-2">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </div>
    </LoadingRegion>
  );
}

/* ------------------------------------------------------------------ */

type EditableKey = "name" | "address" | "dic";

function ProfileReview({
  profile,
  calculatorInput,
}: {
  profile: CompanyProfile;
  calculatorInput: string;
}) {
  const [confirm, confirmAction, confirming] = useActionState<ConfirmState, FormData>(
    confirmCompanyAction,
    {},
  );
  const [overrides, setOverrides] = React.useState<Partial<Record<EditableKey, string>>>({});
  const [manual, setManual] = React.useState({ name: "", legalForm: "sro", address: "" });
  const [taxRegime, setTaxRegime] = React.useState("");
  const ares = profile.ares;
  const subject = ares.status === "ok" ? ares.data : null;
  const isOsvc = subject ? subject.isNaturalPerson : manual.legalForm === "osvc";
  const aresSource = { source: "registry" as const, detail: `ARES, ${sourceDate(ares)}` };

  return (
    <div className="flex flex-col gap-6" aria-live="polite">
      {subject ? (
        <Card className="flex flex-col gap-5 p-5 sm:p-6">
          <div className="flex items-start gap-4">
            <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary">
              <Building2 aria-hidden className="size-5" />
            </span>
            <div className="flex min-w-0 flex-col gap-0.5">
              <h2 className="text-xl font-bold tracking-heading text-foreground">
                {overrides.name ?? subject.name}
              </h2>
              <p className="text-sm text-muted-foreground nums">IČO {subject.ico}</p>
            </div>
          </div>
          <dl className="flex flex-col divide-y divide-border">
            <EditableRow
              label="Obchodní jméno"
              value={subject.name}
              override={overrides.name}
              source={aresSource}
              onSave={(v) => setOverrides((o) => ({ ...o, name: v }))}
            />
            <StaticRow label="Právní forma" value={subject.legalForm} source={aresSource} />
            <EditableRow
              label="Sídlo"
              value={subject.address.text}
              override={overrides.address}
              source={aresSource}
              onSave={(v) => setOverrides((o) => ({ ...o, address: v }))}
            />
            {subject.foundedOn ? (
              <StaticRow
                label="Datum vzniku"
                value={formatDate(subject.foundedOn)}
                source={aresSource}
              />
            ) : null}
            <EditableRow
              label="DIČ"
              value={subject.dic ?? "Neplátce DPH"}
              override={overrides.dic}
              source={aresSource}
              inputHint="Ve tvaru CZ12345678"
              onSave={(v) => setOverrides((o) => ({ ...o, dic: v }))}
            />
            {subject.nace.length ? (
              <StaticRow
                label="Obory (CZ-NACE)"
                value={subject.nace.join(", ")}
                source={aresSource}
              />
            ) : null}
            <StatutoryRow profile={profile} />
          </dl>
        </Card>
      ) : (
        <ManualEntry profile={profile} manual={manual} setManual={setManual} />
      )}

      <ChecksList profile={profile} />

      {isOsvc ? <TaxRegimeQuestion value={taxRegime} onChange={setTaxRegime} /> : null}

      <form
        action={confirmAction}
        className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5 shadow-sm sm:p-6"
      >
        <input type="hidden" name="ico" value={profile.ico} />
        <input type="hidden" name="overrides" value={JSON.stringify(overrides)} />
        <input type="hidden" name="manual" value={subject ? "" : JSON.stringify(manual)} />
        <input type="hidden" name="taxRegime" value={isOsvc ? taxRegime : ""} />
        <input type="hidden" name="calculatorInput" value={calculatorInput} />
        <label className="flex cursor-pointer items-start gap-3 text-[0.9375rem] leading-6 text-foreground">
          <input
            type="checkbox"
            name="authority"
            required
            className="mt-0.5 size-5 shrink-0 accent-[var(--color-primary)]"
          />
          Potvrzuji, že za tuto firmu smím jednat (jsem majitel, jednatel, nebo k tomu mám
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
        <p className="text-center text-sm text-muted-foreground">Dál: na co a kolik potřebujete</p>
      </form>
    </div>
  );
}

function StaticRow({
  label,
  value,
  source,
}: {
  label: string;
  value: string;
  source: { source: "registry"; detail: string };
}) {
  return (
    <div className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="flex flex-col gap-1">
        <span className="text-[0.9375rem] text-foreground">{value}</span>
        <SourceBadge {...source} />
      </dd>
    </div>
  );
}

function EditableRow({
  label,
  value,
  override,
  source,
  inputHint,
  onSave,
}: {
  label: string;
  value: string;
  override?: string;
  source: { source: "registry"; detail: string };
  inputHint?: string;
  onSave: (value: string) => void;
}) {
  const [editing, setEditing] = React.useState(false);
  const [draft, setDraft] = React.useState(override ?? value);
  const id = React.useId();
  if (editing) {
    return (
      <div className="flex flex-col gap-2 py-3">
        <dt className="sr-only">{label}</dt>
        <dd className="flex flex-col gap-2">
          <Field label={label} hint={inputHint} id={id}>
            <Input value={draft} onChange={(e) => setDraft(e.target.value)} autoFocus />
          </Field>
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              onClick={() => {
                if (draft.trim()) onSave(draft.trim());
                setEditing(false);
              }}
            >
              Uložit opravu
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(false)}>
              Zrušit
            </Button>
          </div>
        </dd>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="flex items-start justify-between gap-3">
        <span className="flex min-w-0 flex-col gap-1">
          <span className="text-[0.9375rem] break-words text-foreground">{override ?? value}</span>
          {override ? (
            <SourceBadge source="user" detail={`opraveno, v ARES: ${value}`} />
          ) : (
            <SourceBadge {...source} />
          )}
        </span>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => setEditing(true)}
          aria-label={`Opravit: ${label}`}
        >
          <Pencil aria-hidden /> <span className="hidden sm:inline">Opravit</span>
        </Button>
      </dd>
    </div>
  );
}

function StatutoryRow({ profile }: { profile: CompanyProfile }) {
  const vr = profile.vr;
  if (vr.status === "not_applicable") return null;
  return (
    <div className="flex flex-col gap-1 py-3 last:pb-0">
      <dt className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <Users aria-hidden className="size-4" /> Statutární orgán
      </dt>
      <dd className="flex flex-col gap-1">
        {vr.status === "ok" && vr.data.statutoryBodies.length ? (
          <ul className="flex flex-col gap-1 text-[0.9375rem] text-foreground">
            {vr.data.statutoryBodies.flatMap((body) =>
              body.members.map((m) => (
                <li key={body.name + m.name}>
                  {m.name}
                  {m.role ? <span className="text-muted-foreground"> – {m.role}</span> : null}
                </li>
              )),
            )}
          </ul>
        ) : (
          <span className="text-[0.9375rem] text-muted-foreground">
            {vr.status === "unavailable"
              ? "Veřejný rejstřík teď neodpovídá – doplníme později."
              : "Neuvedeno"}
          </span>
        )}
        {vr.status === "ok" ? (
          <SourceBadge source="registry" detail={`Veřejný rejstřík (ARES), ${sourceDate(vr)}`} />
        ) : null}
      </dd>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function ManualEntry({
  profile,
  manual,
  setManual,
}: {
  profile: CompanyProfile;
  manual: { name: string; legalForm: string; address: string };
  setManual: React.Dispatch<
    React.SetStateAction<{ name: string; legalForm: string; address: string }>
  >;
}) {
  return (
    <Card className="flex flex-col gap-5 p-5 sm:p-6">
      <Alert tone="warning" title="Registr ARES teď neodpovídá">
        Nevadí – vyplňte prosím základní údaje ručně a pokračujte. Údaje později ověříme.
      </Alert>
      <p className="text-sm text-muted-foreground nums">IČO {profile.ico}</p>
      <Field label="Obchodní jméno">
        <Input
          value={manual.name}
          onChange={(e) => setManual((m) => ({ ...m, name: e.target.value }))}
          autoComplete="organization"
        />
      </Field>
      <Field label="Právní forma">
        <NativeSelect
          value={manual.legalForm}
          onChange={(e) => setManual((m) => ({ ...m, legalForm: e.target.value }))}
        >
          <option value="sro">Společnost s ručením omezeným (s.r.o.)</option>
          <option value="as">Akciová společnost (a.s.)</option>
          <option value="osvc">Živnostník (OSVČ)</option>
          <option value="jina">Jiná</option>
        </NativeSelect>
      </Field>
      <Field label="Sídlo" hint="Ulice a číslo, PSČ, obec">
        <Input
          value={manual.address}
          onChange={(e) => setManual((m) => ({ ...m, address: e.target.value }))}
          autoComplete="street-address"
        />
      </Field>
      <SourceBadge source="user" detail="vyplníte ručně" />
    </Card>
  );
}

/* ------------------------------------------------------------------ */

function CheckRow({
  tone,
  title,
  children,
}: {
  tone: "ok" | "attention" | "neutral";
  title: string;
  children?: React.ReactNode;
}) {
  const Icon = tone === "ok" ? CircleCheck : tone === "attention" ? TriangleAlert : Info;
  return (
    <li className="flex gap-3 py-3 first:pt-0 last:pb-0">
      <Icon
        aria-hidden
        className={`mt-0.5 size-5 shrink-0 ${tone === "ok" ? "text-success-700" : tone === "attention" ? "text-warning-700" : "text-neutral-600"}`}
      />
      <div className="flex min-w-0 flex-col gap-1">
        <p className="font-semibold text-foreground">{title}</p>
        {children ? (
          <div className="flex flex-col gap-1 text-sm leading-6 text-neutral-700">{children}</div>
        ) : null}
      </div>
    </li>
  );
}

function ChecksList({ profile }: { profile: CompanyProfile }) {
  const { insolvency, vat, collection } = profile;
  return (
    <Card className="flex flex-col gap-3 p-5 sm:p-6">
      <h2 className="text-lg font-bold tracking-heading text-foreground">Kontroly v registrech</h2>
      <ul className="flex flex-col divide-y divide-border">
        {insolvency.status === "ok" && insolvency.data.hasActiveProceeding ? (
          <CheckRow
            tone="attention"
            title="Firma je v insolvenčním rejstříku – poradce vás bude kontaktovat"
          >
            <p>
              Pokračovat můžete. Insolvence úvěr komplikuje, poradce s vámi probere, jaké máte
              možnosti.
            </p>
            {insolvency.data.proceedings.map((p) => (
              <p key={p.caseNumber}>
                Řízení {p.caseNumber}
                {p.detailUrl ? (
                  <>
                    {" · "}
                    <a
                      href={p.detailUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-primary underline underline-offset-2"
                    >
                      detail v rejstříku
                    </a>
                  </>
                ) : null}
              </p>
            ))}
            <SourceBadge
              source="registry"
              detail={`Insolvenční rejstřík, ${sourceDate(insolvency)}`}
            />
          </CheckRow>
        ) : insolvency.status === "ok" ? (
          <CheckRow tone="ok" title="Bez záznamu v insolvenčním rejstříku">
            <SourceBadge
              source="registry"
              detail={`Insolvenční rejstřík, ${sourceDate(insolvency)}`}
            />
          </CheckRow>
        ) : (
          <CheckRow tone="neutral" title="Insolvenční rejstřík teď neodpovídá">
            <p>Nevadí, ověříme to později. Můžete pokračovat.</p>
          </CheckRow>
        )}

        {vat.status === "ok" && vat.data.reliability === "nespolehlivy" ? (
          <CheckRow tone="attention" title="Firma je vedená jako nespolehlivý plátce DPH">
            <p>
              {vat.data.unreliableSince ? `Od ${formatDate(vat.data.unreliableSince)}. ` : null}
              Banky to sledují. Poradce s vámi probere, co to pro úvěr znamená a jak to napravit.
            </p>
            <SourceBadge source="registry" detail={`Registr plátců DPH, ${sourceDate(vat)}`} />
          </CheckRow>
        ) : vat.status === "ok" && vat.data.reliability === "spolehlivy" ? (
          <CheckRow tone="ok" title="Spolehlivý plátce DPH">
            <SourceBadge source="registry" detail={`Registr plátců DPH, ${sourceDate(vat)}`} />
          </CheckRow>
        ) : vat.status === "ok" ? (
          <CheckRow tone="neutral" title="V registru plátců DPH jsme firmu nenašli">
            <p>Pokud jste plátce DPH, zkontrolujte prosím DIČ.</p>
          </CheckRow>
        ) : vat.status === "not_applicable" ? (
          <CheckRow tone="neutral" title="Není plátce DPH">
            <p>{vat.reason}</p>
          </CheckRow>
        ) : (
          <CheckRow tone="neutral" title="Registr plátců DPH teď neodpovídá">
            <p>Nevadí, ověříme to později. Můžete pokračovat.</p>
          </CheckRow>
        )}

        {collection?.applicable ? (
          <CheckRow tone="neutral" title="Účetní závěrky ve sbírce listin">
            <p>{collection.note}</p>
            <a
              href={collection.searchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-fit items-center gap-1 font-semibold text-primary underline underline-offset-2"
            >
              Otevřít sbírku listin <ExternalLink aria-hidden className="size-3.5" />
            </a>
          </CheckRow>
        ) : null}
      </ul>
    </Card>
  );
}

/* ------------------------------------------------------------------ */

const taxRegimes = [
  {
    value: "danova_evidence",
    label: "Skutečné výdaje (daňová evidence)",
    docs: "Daňová přiznání za poslední 2 roky a přehledy pro sociální a zdravotní pojišťovnu.",
  },
  {
    value: "pausalni_vydaje",
    label: "Paušální výdaje (procentem z příjmů)",
    docs: "Daňová přiznání za poslední 2 roky. Banky počítají příjem z dílčího základu daně.",
  },
  {
    value: "pausalni_dan",
    label: "Paušální daň (měsíční platba)",
    docs: "Přiznání se nepodává – doložíte výpisy z podnikatelského účtu a přehled příjmů.",
  },
  { value: "nevim", label: "Nevím jistě", docs: "Nevadí, upřesníte to s námi v kroku Dokumenty." },
];

function TaxRegimeQuestion({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const selected = taxRegimes.find((r) => r.value === value);
  return (
    <Card className="flex flex-col gap-4 p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <FileText aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-bold tracking-heading text-foreground">
            Jak platíte daň z podnikání?
          </h2>
          <p className="text-sm leading-6 text-neutral-700">
            Živnostníci nezakládají účetní závěrky do sbírky listin. Banka vychází z daňových
            přiznání – podle režimu připravíme správné podklady.
          </p>
        </div>
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="sr-only">Daňový režim</legend>
        {taxRegimes.map((regime) => (
          <label
            key={regime.value}
            className="flex cursor-pointer items-center gap-3 rounded-md border border-border px-3 py-3 text-[0.9375rem] text-foreground has-[:checked]:border-primary has-[:checked]:bg-primary-soft"
          >
            <input
              type="radio"
              name="taxRegimeChoice"
              value={regime.value}
              checked={value === regime.value}
              onChange={() => onChange(regime.value)}
              className="size-4 accent-[var(--color-primary)]"
            />
            {regime.label}
          </label>
        ))}
      </fieldset>
      {selected ? (
        <p
          className="rounded-md bg-surface-muted p-3 text-sm leading-6 text-neutral-700"
          aria-live="polite"
        >
          <strong className="text-foreground">Co budeme potřebovat:</strong> {selected.docs}
        </p>
      ) : null}
    </Card>
  );
}
