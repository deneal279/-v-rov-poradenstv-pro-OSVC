import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import {
  ArrowLeft,
  CircleCheck,
  CircleX,
  Download,
  ExternalLink,
  Mail,
  Phone,
  ShieldAlert,
} from "lucide-react";
import { metricDisplay, termLabel } from "@/lib/analysis";
import { docTypeLabels } from "@/lib/documents/types";
import { formatCzk, formatDate, formatDateTime, formatPercent } from "@/lib/format";
import { purposeLabels, type LoanPurpose } from "@/lib/scoring/config";
import { cn } from "@/lib/utils";
import { requireSession } from "@/server/auth/session";
import { advisorCaseDetail } from "@/server/services/advisor";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  CaseStatusBadge,
  caseStatusMeta,
  type CaseStatus,
} from "@/components/ui/case-status-badge";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";
import { Toaster } from "@/components/ui/toast";
import { ConsumerDecision, DealForm, NotesPanel, QuickActions, TasksPanel } from "./case-client";

export const metadata: Metadata = { title: "Detail případu" };

const SECTIONS = [
  ["prehled", "Přehled"],
  ["cisla", "Čísla"],
  ["dokumenty", "Dokumenty"],
  ["analyza", "Analýza"],
  ["poskytovatele", "Poskytovatelé"],
  ["obchod", "Obchod"],
  ["historie", "Historie"],
] as const;

const PRODUCTS: Array<[string, string]> = [
  ["investicni_uver", "Investiční úvěr"],
  ["provozni_uver", "Provozní úvěr"],
  ["kontokorent", "Kontokorent"],
  ["leasing", "Leasing"],
  ["faktoring", "Faktoring"],
  ["zaruka_nrb", "Úvěr se zárukou NRB"],
];

function Section({
  id,
  title,
  children,
  className,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Card
      id={id}
      className={cn("flex scroll-mt-24 flex-col gap-3 p-5", className)}
      aria-labelledby={`${id}-h`}
    >
      <h2 id={`${id}-h`} className="text-lg font-bold tracking-heading text-foreground">
        {title}
      </h2>
      {children}
    </Card>
  );
}

const value = (v: { unit: string; value_numeric: string | null; value_text: string | null }) =>
  v.unit === "text"
    ? (v.value_text ?? "—")
    : v.value_numeric === null
      ? "—"
      : v.unit === "CZK"
        ? formatCzk(Number(v.value_numeric))
        : String(Number(v.value_numeric));

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await requireSession({
    roles: ["poradce", "admin"],
    next: `/poradce/pripad/${id}`,
  });
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  await connection();
  const d = await advisorCaseDetail(session, id);
  if (!d) notFound();
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Prague" }).format(new Date());
  const r = d.analysis?.result;
  const status = d.kase.status as CaseStatus;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-extrabold tracking-display text-foreground sm:text-3xl">
            {d.company.name}
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span className="nums">IČO {d.company.ico}</span>
            <CaseStatusBadge status={status} />
            {r ? <Badge tone="primary">Skóre {r.score}/100</Badge> : null}
            {d.kase.requested_amount ? (
              <span className="nums">{formatCzk(Number(d.kase.requested_amount))}</span>
            ) : null}
          </div>
        </div>
        <QuickActions caseId={d.kase.id} status={status} />
      </div>

      {status === "k_posouzeni" ? (
        <ConsumerDecision caseId={d.kase.id} reason={d.kase.consumer_purpose_reason} />
      ) : null}

      <nav
        aria-label="Části případu"
        className="sticky top-0 z-10 -mx-4 overflow-x-auto border-b border-border bg-background/95 px-4 py-2 backdrop-blur"
      >
        <ul className="flex gap-1 text-sm whitespace-nowrap">
          {SECTIONS.map(([sid, label]) => (
            <li key={sid}>
              <a
                href={`#${sid}`}
                className="block rounded-md px-3 py-1.5 font-medium text-foreground hover:bg-neutral-100"
              >
                {label}
              </a>
            </li>
          ))}
          <li>
            <a
              href="#ukoly"
              className="block rounded-md px-3 py-1.5 font-medium text-foreground hover:bg-neutral-100"
            >
              Úkoly a poznámky
            </a>
          </li>
        </ul>
      </nav>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-4">
          <Section id="prehled" title="Přehled firmy a požadavku">
            <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
              {[
                ["Právní forma", d.company.legal_form ?? "—"],
                ["Sídlo", d.company.address?.text ?? "—"],
                ["Vznik", d.company.founded_on ? formatDate(d.company.founded_on) : "—"],
                ["DIČ", d.company.dic ?? "—"],
                ["Daňový režim", d.company.tax_regime ?? "—"],
                ["CZ-NACE", d.company.nace.length ? d.company.nace.slice(0, 4).join(", ") : "—"],
                [
                  "Účel",
                  d.kase.purpose_category
                    ? purposeLabels[d.kase.purpose_category as LoanPurpose]
                    : "—",
                ],
                ["Popis od klienta", d.kase.purpose_description ?? "—"],
                [
                  "Insolvence",
                  d.company.registry_flags?.insolvence
                    ? "ANO – v rejstříku"
                    : d.company.registry_flags?.insolvence === false
                      ? "Bez záznamu"
                      : "Neověřeno",
                ],
                [
                  "Plátce DPH",
                  d.company.registry_flags?.nespolehlivy_platce_dph
                    ? "Nespolehlivý plátce"
                    : "Bez problému",
                ],
              ].map(([k, v]) => (
                <div key={k} className="flex flex-col">
                  <dt className="text-xs text-muted-foreground">{k}</dt>
                  <dd
                    className={cn(
                      "text-foreground",
                      (v.startsWith("ANO") || v.startsWith("Nespolehlivý")) &&
                        "font-semibold text-error-700",
                    )}
                  >
                    {v}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="text-xs text-muted-foreground">
              Zdroj:{" "}
              {d.company.source === "manual"
                ? "ručně zadáno klientem"
                : "registry (ARES, ISIR, DPH)"}
              {Object.keys(d.company.profile_overrides ?? {}).length
                ? " · některé údaje klient opravil"
                : ""}
              .
            </p>
            <div className="flex flex-col gap-1 border-t border-border pt-3">
              <h3 className="text-sm font-semibold text-foreground">Kontakt na klienta</h3>
              {d.contacts.map((c) => (
                <div key={c.email} className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                  <span className="text-foreground">{c.full_name ?? "—"}</span>
                  <a
                    href={`mailto:${c.email}`}
                    className="inline-flex items-center gap-1 text-primary underline underline-offset-2"
                  >
                    <Mail aria-hidden className="size-3.5" />
                    {c.email}
                  </a>
                  {c.phone ? (
                    <a
                      href={`tel:${c.phone.replace(/\s/g, "")}`}
                      className="inline-flex items-center gap-1 text-primary underline underline-offset-2"
                    >
                      <Phone aria-hidden className="size-3.5" />
                      {c.phone}
                    </a>
                  ) : null}
                </div>
              ))}
            </div>
          </Section>

          <Section id="cisla" title="Čísla ze zdrojů">
            {d.values.length ? (
              <div
                className="overflow-x-auto"
                tabIndex={0}
                role="region"
                aria-label="Vytěžené hodnoty"
              >
                <table className="w-full min-w-[38rem] text-left text-sm">
                  <thead className="text-xs text-muted-foreground">
                    <tr>
                      <th scope="col" className="py-2 pr-3 font-medium">
                        Hodnota
                      </th>
                      <th scope="col" className="py-2 pr-3 text-right font-medium">
                        Částka
                      </th>
                      <th scope="col" className="py-2 pr-3 font-medium">
                        Zdroj
                      </th>
                      <th scope="col" className="py-2 font-medium">
                        Stav
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.values.map((v) => (
                      <tr key={v.id} className="border-t border-border align-top">
                        <th scope="row" className="py-2 pr-3 font-medium text-foreground">
                          {v.label}
                          {v.period_label ? (
                            <span className="font-normal text-muted-foreground">
                              {" "}
                              · {v.period_label}
                            </span>
                          ) : null}
                        </th>
                        <td className="py-2 pr-3 text-right nums">{value(v)}</td>
                        <td className="py-2 pr-3 text-xs">
                          <a
                            href={`/api/dokumenty/${v.document_id}/stahnout?nahled=1`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-primary underline underline-offset-2"
                          >
                            {docTypeLabels[v.doc_type]}
                            {v.source_page ? `, str. ${v.source_page}` : ""}
                          </a>
                          {v.source_quote ? (
                            <q className="block text-muted-foreground italic">{v.source_quote}</q>
                          ) : null}
                        </td>
                        <td className="py-2">
                          {v.status === "potvrzeno" ? (
                            <Badge tone="success">Potvrdil klient</Badge>
                          ) : v.status === "opraveno" ? (
                            <Badge
                              tone="info"
                              title={
                                v.ai_value_numeric
                                  ? `AI přečetla ${formatCzk(Number(v.ai_value_numeric))}`
                                  : undefined
                              }
                            >
                              Opravil klient
                            </Badge>
                          ) : (
                            <Badge tone="warning">
                              Nepotvrzeno
                              {v.confidence ? ` (${formatPercent(Number(v.confidence), 0)})` : ""}
                            </Badge>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Klient zatím nepotvrdil žádná čísla.</p>
            )}
          </Section>

          <Section id="dokumenty" title={`Dokumenty (${d.documents.length})`}>
            <ul className="flex flex-col divide-y divide-border">
              {d.documents.map((doc) => (
                <li
                  key={doc.id}
                  className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm"
                >
                  <span className="font-medium text-foreground">{docTypeLabels[doc.doc_type]}</span>
                  {doc.period_label ? (
                    <span className="text-muted-foreground">{doc.period_label}</span>
                  ) : null}
                  <span className="text-xs break-all text-muted-foreground">
                    {doc.original_filename}
                  </span>
                  {doc.suspicious_content ? (
                    <Badge tone="warning">
                      <ShieldAlert aria-hidden />
                      Podezřelý obsah
                    </Badge>
                  ) : null}
                  <span className="ml-auto flex gap-3">
                    <a
                      href={`/api/dokumenty/${doc.id}/stahnout?nahled=1`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-primary underline underline-offset-2"
                    >
                      <ExternalLink aria-hidden className="size-3.5" />
                      Náhled<span className="sr-only"> {doc.original_filename}</span>
                    </a>
                    <a
                      href={`/api/dokumenty/${doc.id}/stahnout`}
                      className="inline-flex items-center gap-1 text-primary underline underline-offset-2"
                    >
                      <Download aria-hidden className="size-3.5" />
                      Stáhnout<span className="sr-only"> {doc.original_filename}</span>
                    </a>
                  </span>
                </li>
              ))}
            </ul>
            {d.packages.length ? (
              <div className="flex flex-col gap-1 border-t border-border pt-3">
                <h3 className="text-sm font-semibold text-foreground">Balíčky pro banku</h3>
                {d.packages.map((p) => (
                  <a
                    key={p.id}
                    href={`/api/balicek/${p.id}?stahnout=1`}
                    className="inline-flex w-fit items-center gap-1 text-sm text-primary underline underline-offset-2"
                  >
                    <Download aria-hidden className="size-3.5" />
                    Verze {p.version} · {formatDate(p.created_at)} · {p.page_count} stran
                  </a>
                ))}
              </div>
            ) : null}
          </Section>

          <Section id="analyza" title="Analýza připravenosti">
            {r ? (
              <>
                <p className="text-sm text-foreground">
                  <strong>{r.score}/100</strong> – {r.band.label}.{" "}
                  {r.capacity.headline
                    ? `Orientační rozpětí ${formatCzk(r.capacity.headline.low)} – ${formatCzk(r.capacity.headline.high)} na ${termLabel(r.capacity.headline.termMonths)}.`
                    : (r.capacity.blockedReason ?? "")}
                </p>
                {r.knockouts.length ? (
                  <ul className="text-sm text-error-700">
                    {r.knockouts.map((k) => (
                      <li key={k.key}>⚠ {k.message}</li>
                    ))}
                  </ul>
                ) : null}
                <div className="grid gap-2 sm:grid-cols-3">
                  {(
                    [
                      "ebitda",
                      "dscrWithRequest",
                      "debtToEbitda",
                      "equityRatio",
                      "revenueTrend",
                      "liquidityMonths",
                    ] as const
                  ).map((k) => (
                    <div key={k} className="rounded-md bg-surface-muted p-2">
                      <p className="text-xs text-muted-foreground">
                        {
                          {
                            ebitda: "EBITDA",
                            dscrWithRequest: "DSCR s úvěrem",
                            debtToEbitda: "Dluh ÷ EBITDA",
                            equityRatio: "Vlastní kapitál",
                            revenueTrend: "Trend tržeb",
                            liquidityMonths: "Rezerva (měsíce)",
                          }[k]
                        }
                      </p>
                      <p className="font-semibold text-foreground nums">
                        {metricDisplay(k, r.metrics[k].value)}
                      </p>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">
                  Doporučené typy: {r.products.map((p) => p.label).join(", ") || "—"} · pravidla v
                  {d.analysis?.version ?? "—"} · {formatDateTime(d.analysis!.created_at)}
                </p>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">Analýza zatím není spočítaná.</p>
            )}
          </Section>

          <Section id="poskytovatele" title="Návrh poskytovatelů">
            <p className="text-sm text-muted-foreground">
              Podle matice poskytovatelů. Je to jen návrh – rozhodujete vy.
            </p>
            {d.matches.length ? (
              <ul className="flex flex-col gap-2">
                {d.matches.map((m) => (
                  <li
                    key={m.provider.id}
                    className={cn(
                      "flex flex-col gap-1 rounded-md border p-3 text-sm",
                      m.fits ? "border-success-200" : "border-border",
                    )}
                    data-provider={m.provider.name}
                  >
                    <div className="flex items-center gap-2">
                      {m.fits ? (
                        <CircleCheck aria-hidden className="size-4 text-success-700" />
                      ) : (
                        <CircleX aria-hidden className="size-4 text-muted-foreground" />
                      )}
                      <span className="font-semibold text-foreground">{m.provider.name}</span>
                      <Badge tone={m.fits ? "success" : "neutral"}>
                        {m.fits ? "Vhodný" : "Spíše ne"}
                      </Badge>
                    </div>
                    {m.unmet.length ? (
                      <p className="text-neutral-700">Nesplňuje: {m.unmet.join(", ")}.</p>
                    ) : null}
                    {m.met.length ? (
                      <p className="text-muted-foreground">Splňuje: {m.met.join(", ")}.</p>
                    ) : null}
                    {m.missingDocs.length ? (
                      <p className="text-warning-700">
                        Chybí dokumenty: {m.missingDocs.join(", ")}.
                      </p>
                    ) : null}
                    {m.provider.notes ? (
                      <p className="text-xs text-muted-foreground">{m.provider.notes}</p>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                Matice poskytovatelů je prázdná – doplní ji admin.
              </p>
            )}
          </Section>

          <Section id="obchod" title="Evidence obchodu">
            <DealForm
              caseId={d.kase.id}
              deal={d.deal}
              providers={d.providers.map((p) => ({ id: p.id, name: p.name }))}
              products={PRODUCTS}
            />
          </Section>

          <Section id="historie" title="Historie stavů a přístupů">
            <ol className="flex flex-col gap-2 text-sm">
              {d.history.map((h, i) => (
                <li key={i} className="flex flex-wrap gap-x-2">
                  <span className="text-muted-foreground nums">{formatDateTime(h.created_at)}</span>
                  <span className="font-medium text-foreground">
                    {caseStatusMeta[h.to_status as CaseStatus]?.label ?? h.to_status}
                  </span>
                  <span className="text-muted-foreground">· {h.who ?? "systém"}</span>
                  {h.reason ? <span className="w-full text-neutral-700">„{h.reason}“</span> : null}
                </li>
              ))}
            </ol>
            {d.decisions.length ? (
              <div className="border-t border-border pt-3 text-sm">
                <h3 className="font-semibold text-foreground">Rozhodnutí o účelu</h3>
                {d.decisions.map((x, i) => (
                  <p key={i} className="text-neutral-700">
                    {x.decision === "podnikatelsky" ? "Podnikatelský" : "Spotřebitelský"} –{" "}
                    {x.reason} ({x.who}, {formatDateTime(x.decided_at)})
                  </p>
                ))}
              </div>
            ) : null}
            {d.auditRows.length ? (
              <details className="border-t border-border pt-3 text-sm">
                <summary className="cursor-pointer font-semibold text-foreground">
                  Audit – kdo případ viděl a měnil ({d.auditRows.length})
                </summary>
                <ul className="mt-2 flex flex-col gap-1 text-xs text-neutral-700">
                  {d.auditRows.map((a, i) => (
                    <li key={i} className="nums">
                      {formatDateTime(a.created_at)} · {a.who ?? a.actor_role ?? "systém"} ·{" "}
                      {a.action}
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}
          </Section>
        </div>

        <div id="ukoly" className="flex scroll-mt-24 flex-col gap-4">
          <Section id="ukoly-seznam" title="Úkoly">
            <TasksPanel caseId={d.kase.id} tasks={d.tasks} today={today} />
          </Section>
          <Section id="poznamky" title="Poznámky">
            <NotesPanel caseId={d.kase.id} notes={d.notes} />
          </Section>
        </div>
      </div>
    </div>
  );
}

export default function AdvisorCasePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <div className="container-page flex max-w-[90rem] flex-col gap-4 py-6 sm:py-8">
      <Link
        href="/poradce"
        className="inline-flex w-fit items-center gap-1 text-sm font-semibold text-primary underline underline-offset-2"
      >
        <ArrowLeft aria-hidden className="size-4" />
        Všechny případy
      </Link>
      <Suspense
        fallback={
          <LoadingRegion label="Načítáme případ…">
            <Skeleton className="h-12 w-1/2" />
            <div className="grid gap-4 lg:grid-cols-3">
              <Skeleton className="h-96 rounded-lg lg:col-span-2" />
              <Skeleton className="h-96 rounded-lg" />
            </div>
          </LoadingRegion>
        }
      >
        <Content params={params} />
      </Suspense>
      <Toaster />
    </div>
  );
}
