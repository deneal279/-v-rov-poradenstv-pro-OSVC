import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ChevronDown, Download, ExternalLink, ShieldCheck } from "lucide-react";
import { DEMO_SAMPLES } from "@/lib/documents/demo-samples";
import { MAX_UPLOAD_BYTES } from "@/lib/documents/types";
import { missingLabel } from "@/lib/documents/missing-label";
import { formatCzk } from "@/lib/format";
import { purposeLabels, type LoanPurpose } from "@/lib/scoring/config";
import { isDemo } from "@/server/config";
import { requireSession } from "@/server/auth/session";
import {
  activeFirmCase,
  caseDocuments,
  DocumentError,
  ensureChecklist,
} from "@/server/services/documents";
import { Alert } from "@/components/ui/alert";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress-bar";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";
import { Toaster } from "@/components/ui/toast";
import { Checklist } from "./_components/checklist";
import { DocumentList } from "./_components/document-list";
import { UploadProvider } from "./_components/upload-context";
import { Uploader } from "./_components/uploader";

export const metadata: Metadata = { title: "Krok 3: Dokumenty" };

async function Content() {
  const session = await requireSession({ roles: ["firma"], next: "/firma/pruvodce/dokumenty" });
  let state;
  try {
    state = await activeFirmCase(session);
  } catch (error) {
    if (!(error instanceof DocumentError)) throw error;
    redirect("/firma");
  }
  if (state.editable) await ensureChecklist(session);
  const { documents, checklist } = await caseDocuments(session, state.activeCase.id);
  const required = checklist.filter((i) => i.required);
  const requiredDone = required.filter((i) => i.status === "nahrano").length;
  const toReview = documents.filter(
    (d) => d.status === "ke_kontrole" || d.status === "nelze_precist",
  ).length;
  const firstToReview = documents.find((d) => d.status === "ke_kontrole")?.id;
  const processing = documents.some((d) => d.status === "nahrano" || d.status === "zpracovava_se");
  const canCompute =
    toReview === 0 &&
    !processing &&
    documents.some((d) => d.status === "zkontrolovano" && d.values_total > 0);
  const allDone =
    required.length > 0 && requiredDone === required.length && toReview === 0 && !processing;
  const collection = state.company.registry_data?.collection;

  return (
    <UploadProvider>
      <div className="flex flex-col gap-6">
        <p className="text-sm text-muted-foreground">
          Úvěr na:{" "}
          <span className="font-semibold text-foreground">
            {purposeLabels[state.activeCase.purpose_category as LoanPurpose]}
          </span>
          {state.activeCase.requested_amount ? (
            <span className="nums">, {formatCzk(Number(state.activeCase.requested_amount))}</span>
          ) : null}
        </p>
        <Card id="co-banka-potrebuje" className="flex scroll-mt-24 flex-col gap-3 p-5 sm:p-6">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-lg font-bold tracking-heading text-foreground">
              Co banka potřebuje
            </h2>
            <p className="text-sm font-semibold text-foreground nums">
              {requiredDone} z {required.length} povinných
            </p>
          </div>
          <ProgressBar
            value={required.length ? (requiredDone / required.length) * 100 : 0}
            label="Nahrané povinné dokumenty"
          />
          <p className="text-sm text-muted-foreground">
            Seznam podle typu vaší firmy a účelu úvěru. Každá banka může chtít něco navíc – doladí
            to s vámi poradce.
          </p>
          <Checklist items={checklist} />
          {collection?.applicable && collection.searchUrl ? (
            <a
              href={collection.searchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-fit items-center gap-1 text-sm font-semibold text-primary underline underline-offset-2"
            >
              Účetní závěrky najdete ve sbírce listin{" "}
              <ExternalLink aria-hidden className="size-3.5" />
              <span className="sr-only">(otevře se v novém okně)</span>
            </a>
          ) : null}
        </Card>

        {state.editable ? (
          <Uploader maxSizeMb={Math.round(MAX_UPLOAD_BYTES / 1024 / 1024)} />
        ) : (
          <Alert tone="info" title="Případ je u poradce">
            Dokumenty teď nejde měnit. Když bude potřeba něco doplnit, poradce vám dá vědět.
          </Alert>
        )}

        <p className="flex items-start gap-2 text-sm text-muted-foreground">
          <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-success-700" />
          Dokumenty ukládáme šifrovaně v EU a vidíte je jen vy a váš poradce. Kdykoli je můžete
          smazat.
        </p>

        <section
          id="nahrane"
          aria-labelledby="nahrane-title"
          className="flex scroll-mt-24 flex-col gap-3"
        >
          <h2 id="nahrane-title" className="text-lg font-bold tracking-heading text-foreground">
            Nahrané dokumenty
          </h2>
          {documents.length === 0 ? (
            // Výzva k nahrání je o kus výš – tady jen tichá informace, žádný druhý prázdný stav.
            <p className="rounded-lg border border-dashed border-border px-4 py-3 text-sm text-muted-foreground">
              Zatím tu nic není. Nahrané dokumenty se objeví tady i se stavem čtení.
            </p>
          ) : (
            <DocumentList documents={documents} editable={state.editable} />
          )}
        </section>

        {isDemo ? (
          <details className="group rounded-lg border border-border bg-surface p-5 [&_summary::-webkit-details-marker]:hidden">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-md font-bold text-foreground">
              <h2>Ukázka: vzorové dokumenty k vyzkoušení</h2>
              <ChevronDown
                aria-hidden
                className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
              />
            </summary>
            <p className="mt-3 text-sm text-muted-foreground">
              Smyšlené dokumenty pro vyzkoušení. Stáhněte si je a nahrajte zpět. Dva z nich obsahují
              škodlivou instrukci pro AI, jeden je podvržený soubor.
            </p>
            <ul className="mt-3 grid gap-1 sm:grid-cols-2">
              {DEMO_SAMPLES.map((s) => (
                <li key={s.name}>
                  <a
                    href={`/api/demo/vzory/${s.name}`}
                    download
                    className="inline-flex items-start gap-1.5 text-sm text-primary underline underline-offset-2"
                  >
                    <Download aria-hidden className="mt-0.5 size-3.5 shrink-0" />
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          </details>
        ) : null}

        <div className="sticky bottom-0 z-20 -mx-4 flex flex-col gap-2 border-t border-border bg-background/95 px-4 py-4 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:px-0 sm:backdrop-blur-none">
          {canCompute ? (
            <Link
              href="/firma/pruvodce/vysledek"
              className={buttonVariants({ size: "lg" })}
              aria-describedby="dalsi-krok"
            >
              Spočítat připravenost
            </Link>
          ) : processing && toReview === 0 ? (
            <Button size="lg" disabled aria-describedby="dalsi-krok">
              Čteme dokumenty…
            </Button>
          ) : toReview > 0 ? (
            <Link
              href={firstToReview ? `/firma/pruvodce/dokumenty/${firstToReview}` : "#nahrane"}
              className={buttonVariants({ size: "lg" })}
              aria-describedby="dalsi-krok"
            >
              {firstToReview ? "Zkontrolovat přečtená čísla" : "Vyřešit nečitelné dokumenty"}
            </Link>
          ) : (
            // Místo šedého neaktivního tlačítka říkáme, co přesně chybí, a vedeme k tomu.
            <a
              href="#co-banka-potrebuje"
              className={buttonVariants({ size: "lg", variant: "secondary" })}
              aria-describedby="dalsi-krok"
            >
              {missingLabel(required.length - requiredDone)}
            </a>
          )}
          <p id="dalsi-krok" className="text-sm text-muted-foreground">
            {toReview > 0
              ? `Zkontrolujte prosím hodnoty v ${toReview} ${toReview === 1 ? "dokumentu" : "dokumentech"}. Bez vašeho potvrzení je do výpočtu nepoužijeme.`
              : processing
                ? "Čteme dokumenty, za chvíli to bude."
                : allDone
                  ? "Máte vše potřebné. Spočítáme připravenost a odhad úvěru."
                  : canCompute
                    ? "Spočítat můžete už teď. S chybějícími dokumenty bude odhad méně přesný."
                    : "Nahrajte povinné dokumenty ze seznamu a zkontrolujte přečtená čísla."}
          </p>
        </div>
      </div>
    </UploadProvider>
  );
}

export default function DocumentsPage() {
  return (
    <div className="container-page flex max-w-2xl flex-col gap-8 py-8 sm:py-12">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-extrabold tracking-display text-foreground">
          Podklady pro banku
        </h1>
        <p className="text-muted-foreground">
          Nahrajte dokumenty, čísla z nich přečteme a vy je jedním pohledem zkontrolujete.
        </p>
      </div>
      <Suspense
        fallback={
          <LoadingRegion label="Načítáme dokumenty…">
            <Skeleton className="h-72 w-full rounded-xl" />
            <Skeleton className="h-40 w-full rounded-lg" />
          </LoadingRegion>
        }
      >
        <Content />
      </Suspense>
      <Toaster />
    </div>
  );
}
