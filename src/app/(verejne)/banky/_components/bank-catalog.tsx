"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Check, Clock, Minus, Quote, SearchX, X } from "lucide-react";
import { routes } from "@/config/site";
import { LOAN_PURPOSES, type LoanPurpose } from "@/lib/scoring/config";
import {
  KIND_LABELS,
  formatRateRange,
  matchCatalog,
  productLabel,
  purposeLabel,
  sortMatches,
  type CatalogMatch,
  type CatalogSort,
  type PublicProvider,
} from "@/lib/banks/catalog";
import { formatCzk, formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChoiceChips } from "@/components/ui/choice-chips";
import { EmptyState } from "@/components/ui/empty-state";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { Label } from "@/components/ui/label";
import { MoneyInput } from "@/components/ui/money-input";

const PURPOSES = LOAN_PURPOSES.filter((p) => p !== "osobni" && p !== "jine");

type HistoryBand = "kratce" | "1-3" | "dlouho";
/** Délka podnikání v pásmech → konzervativní počet měsíců pro párování. */
const HISTORY_MONTHS: Record<HistoryBand, number> = { kratce: 6, "1-3": 12, dlouho: 36 };

const SORT_OPTIONS: { value: CatalogSort; label: string }[] = [
  { value: "shoda", label: "Nejlepší shoda" },
  { value: "sazba", label: "Nejnižší sazba" },
  { value: "rychlost", label: "Nejrychlejší vyřízení" },
];

const FIT_BADGE: Record<
  CatalogMatch["fit"],
  { tone: "success" | "info" | "neutral"; text: string }
> = {
  vhodny: { tone: "success", text: "Sedí na vaše zadání" },
  mozna: { tone: "info", text: "Možná – záleží na detailech" },
  spis_ne: { tone: "neutral", text: "Spíš se nehodí" },
};

/** Barvy avatarů – jen dekorace, text je vždy i vedle. */
const AVATAR = [
  "bg-petrol-100 text-petrol-800",
  "bg-coral-100 text-coral-800",
  "bg-info-50 text-info-700",
  "bg-success-50 text-success-700",
  "bg-warning-50 text-warning-700",
];

function initials(name: string) {
  const words = name
    .replace(/[^\p{L}\s]/gu, "")
    .split(/\s+/)
    .filter(Boolean);
  const last = words.at(-1) ?? "";
  // „Ukázková banka A“ → „A“ by bylo málo; vezmeme první písmeno prvního a posledního slova.
  return ((words[0]?.[0] ?? "") + (words.length > 1 ? last[0] : "")).toUpperCase();
}

export function BankCatalog({ providers }: { providers: PublicProvider[] }) {
  const [purpose, setPurpose] = React.useState<LoanPurpose | "">("");
  const [amount, setAmount] = React.useState<number | null>(null);
  const [osvc, setOsvc] = React.useState<"ano" | "ne" | "">("");
  const [history, setHistory] = React.useState<HistoryBand | "">("");
  const [sort, setSort] = React.useState<CatalogSort>("shoda");

  const filtered = purpose !== "" || amount !== null || osvc !== "" || history !== "";
  const matches = React.useMemo(
    () =>
      sortMatches(
        matchCatalog(providers, {
          purpose: purpose || null,
          amount,
          termMonths: null,
          historyMonths: history === "" ? null : HISTORY_MONTHS[history],
          isOsvc: osvc === "" ? null : osvc === "ano",
        }),
        sort,
      ),
    [providers, purpose, amount, osvc, history, sort],
  );
  const suitable = matches.filter((m) => m.fit !== "spis_ne").length;

  if (providers.length === 0) {
    return (
      <EmptyState
        icon={SearchX}
        title="Přehled zatím připravujeme"
        description="Poskytovatele právě ověřujeme. Mezitím si spočítejte, kolik vám banka orientačně půjčí."
        action={
          <Button asChild variant="accent">
            <Link href={routes.calculator}>Spočítat úvěr</Link>
          </Button>
        }
      />
    );
  }

  const reset = () => {
    setPurpose("");
    setAmount(null);
    setOsvc("");
    setHistory("");
  };

  return (
    <div className="flex flex-col gap-6">
      <section
        aria-labelledby="filtr-nadpis"
        className="flex flex-col gap-5 rounded-xl border border-border bg-surface p-5 shadow-xs sm:p-6"
      >
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="filtr-nadpis" className="text-lg font-bold text-foreground">
            Co potřebujete?
          </h2>
          {filtered ? (
            <Button variant="link" size="sm" onClick={reset}>
              <X aria-hidden /> Zrušit filtr
            </Button>
          ) : null}
        </div>
        <ChoiceChips<LoanPurpose>
          name="banky-ucel"
          legend="Na co si chcete půjčit"
          options={[
            { value: "", label: "Cokoli" },
            ...PURPOSES.map((p) => ({ value: p, label: purposeLabel(p) })),
          ]}
          value={purpose}
          onChange={setPurpose}
        />
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="banky-castka">Kolik si chcete půjčit</Label>
            <MoneyInput
              id="banky-castka"
              value={amount}
              onValueChange={setAmount}
              inputMode="numeric"
              autoComplete="off"
              aria-describedby="banky-castka-hint"
            />
            <p id="banky-castka-hint" className="text-sm text-muted-foreground">
              V korunách, nepovinné.
            </p>
          </div>
          <ChoiceChips<"ano" | "ne">
            name="banky-osvc"
            legend="Podnikáte jako"
            options={[
              { value: "", label: "Nevím / nezáleží" },
              { value: "ano", label: "OSVČ" },
              { value: "ne", label: "Firma (s.r.o., a.s.)" },
            ]}
            value={osvc}
            onChange={setOsvc}
          />
        </div>
        <ChoiceChips<HistoryBand>
          name="banky-historie"
          legend="Jak dlouho podnikáte"
          options={[
            { value: "", label: "Nezáleží" },
            { value: "kratce", label: "Méně než rok" },
            { value: "1-3", label: "1–3 roky" },
            { value: "dlouho", label: "Déle než 3 roky" },
          ]}
          value={history}
          onChange={setHistory}
        />
      </section>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p role="status" className="text-[0.9375rem] text-neutral-700">
          {filtered ? (
            <>
              <strong className="text-foreground">{suitable}</strong> z {providers.length}{" "}
              poskytovatelů může odpovídat vašemu zadání
            </>
          ) : (
            <>
              <strong className="text-foreground">{providers.length}</strong> poskytovatelů v
              přehledu
            </>
          )}
        </p>
        <div className="flex items-center gap-2">
          <Label htmlFor="banky-razeni" className="shrink-0 text-sm">
            Seřadit
          </Label>
          <select
            id="banky-razeni"
            value={sort}
            onChange={(e) => setSort(e.target.value as CatalogSort)}
            className="h-10 rounded-md border border-input bg-surface px-3 text-sm font-medium text-foreground focus-visible:ring-4 focus-visible:ring-petrol-200 focus-visible:outline-none"
          >
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <ul className="flex flex-col gap-4" aria-label="Poskytovatelé">
        {matches.map((match, index) => (
          <li key={match.provider.id}>
            <ProviderCard match={match} showFit={filtered} colorIndex={index} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function ProviderCard({
  match,
  showFit,
  colorIndex,
}: {
  match: CatalogMatch;
  showFit: boolean;
  colorIndex: number;
}) {
  const p = match.provider;
  const rate = formatRateRange(p.rateFrom, p.rateTo);
  const fit = FIT_BADGE[match.fit];
  const headingId = `banka-${p.id}`;
  const facts: { label: string; value: string }[] = [];
  if (p.minAmount !== null || p.maxAmount !== null)
    facts.push({
      label: "Výše",
      value:
        p.minAmount !== null && p.maxAmount !== null
          ? `${formatCzk(p.minAmount)} – ${formatCzk(p.maxAmount)}`
          : p.maxAmount !== null
            ? `až ${formatCzk(p.maxAmount)}`
            : `od ${formatCzk(p.minAmount!)}`,
    });
  if (p.maxTermMonths !== null)
    facts.push({ label: "Splatnost", value: `až ${Math.round(p.maxTermMonths / 12)} let` });
  facts.push({
    label: "Délka podnikání",
    value: p.minHistoryMonths ? `od ${p.minHistoryMonths} měsíců` : "i začínající",
  });
  facts.push({ label: "OSVČ", value: p.allowsOsvc ? "Ano" : "Ne, jen firmy" });

  return (
    <article
      aria-labelledby={headingId}
      className={cn(
        "flex flex-col gap-5 rounded-xl border bg-surface p-5 shadow-xs transition-shadow hover:shadow-md sm:p-6",
        showFit && match.fit === "vhodny" ? "border-success-200" : "border-border",
        showFit && match.fit === "spis_ne" && "opacity-75",
      )}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <span
            aria-hidden
            className={cn(
              "grid size-12 shrink-0 place-items-center rounded-xl text-base font-extrabold",
              AVATAR[colorIndex % AVATAR.length],
            )}
          >
            {initials(p.name)}
          </span>
          <div className="flex min-w-0 flex-col gap-1">
            <h3 id={headingId} className="text-lg leading-6 font-bold text-foreground">
              {p.name}
            </h3>
            <div className="flex flex-wrap gap-1.5">
              <Badge tone="outline">{KIND_LABELS[p.kind]}</Badge>
              {showFit ? <Badge tone={fit.tone}>{fit.text}</Badge> : null}
            </div>
          </div>
        </div>
        {rate ? (
          <div className="flex flex-col sm:items-end">
            <span className="flex items-center gap-1 text-sm text-muted-foreground">
              Orientační sazba
              <InfoTooltip term="Orientační sazba">
                Rozpětí úroku, ve kterém se podle našich zkušeností obvykle pohybují nabídky tohoto
                poskytovatele. Není to nabídka – vaše sazba může být jiná.
              </InfoTooltip>
            </span>
            <span className="text-2xl font-extrabold tracking-heading text-foreground tabular-nums">
              {rate}
            </span>
            {p.ratesUpdatedOn ? (
              <span className="text-xs text-muted-foreground">
                aktualizováno {formatDate(p.ratesUpdatedOn)}
              </span>
            ) : null}
          </div>
        ) : null}
      </div>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-lg bg-neutral-50 p-4 sm:grid-cols-4">
        {facts.map((f) => (
          <div key={f.label} className="flex flex-col gap-0.5">
            <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              {f.label}
            </dt>
            <dd className="text-[0.9375rem] font-semibold text-foreground">{f.value}</dd>
          </div>
        ))}
      </dl>

      {p.products.length ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="sr-only">Produkty:</span>
          {p.products.map((code) => (
            <Badge key={code} tone="primary">
              {productLabel(code)}
            </Badge>
          ))}
          {p.processingDays !== null ? (
            <Badge tone="neutral">
              <Clock aria-hidden /> vyřízení obvykle do {p.processingDays}{" "}
              {p.processingDays === 1 ? "dne" : "dnů"}
            </Badge>
          ) : null}
        </div>
      ) : null}

      {p.summary ? (
        <figure className="flex gap-3 rounded-lg border-l-4 border-petrol-300 bg-primary-soft/60 p-4">
          <Quote aria-hidden className="mt-0.5 size-5 shrink-0 text-petrol-600" />
          <div className="flex flex-col gap-1">
            <figcaption className="text-sm font-bold text-foreground">
              Zkušenosti našich poradců
            </figcaption>
            <blockquote className="text-[0.9375rem] leading-7 text-neutral-800">
              {p.summary}
            </blockquote>
          </div>
        </figure>
      ) : null}

      {p.pros.length || p.cons.length ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {p.pros.length ? (
            <div>
              <h4 className="mb-2 text-sm font-bold text-foreground">Co oceňujeme</h4>
              <ul className="flex flex-col gap-1.5">
                {p.pros.map((t) => (
                  <li key={t} className="flex gap-2 text-[0.9375rem] text-neutral-800">
                    <Check aria-hidden className="mt-1 size-4 shrink-0 text-success-700" />
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {p.cons.length ? (
            <div>
              <h4 className="mb-2 text-sm font-bold text-foreground">Na co si dát pozor</h4>
              <ul className="flex flex-col gap-1.5">
                {p.cons.map((t) => (
                  <li key={t} className="flex gap-2 text-[0.9375rem] text-neutral-800">
                    <Minus aria-hidden className="mt-1 size-4 shrink-0 text-warning-700" />
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}

      {showFit && (match.unmet.length || match.unknown.length) ? (
        <p className="text-sm text-neutral-700">
          <strong className="text-foreground">
            Proč {match.fit === "spis_ne" ? "spíš ne" : "možná"}:
          </strong>{" "}
          {[...match.unmet, ...match.unknown].join(", ")}.
        </p>
      ) : null}

      <div className="flex flex-col gap-2 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          Na co půjčuje: {p.purposes.map(purposeLabel).join(", ").toLocaleLowerCase("cs") || "—"}
        </p>
        <Link
          href={routes.calculator}
          className="inline-flex min-h-11 shrink-0 items-center gap-1.5 text-[0.9375rem] font-semibold whitespace-nowrap text-primary underline decoration-petrol-300 underline-offset-4 hover:decoration-primary"
        >
          Spočítat, kolik mi půjčí <ArrowRight aria-hidden className="size-4" />
        </Link>
      </div>
    </article>
  );
}
