import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { docTypeLabels } from "@/lib/documents/types";
import { requireSession } from "@/server/auth/session";
import { documentForReview } from "@/server/services/documents";
import { Alert } from "@/components/ui/alert";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";
import { Stepper } from "@/components/ui/stepper";
import { Toaster } from "@/components/ui/toast";
import { WIZARD_STEPS } from "../../../_steps";
import { ReviewWorkspace } from "../_components/review-workspace";

export const metadata: Metadata = { title: "Kontrola hodnot" };

const EDITABLE_DOC = ["ke_kontrole", "nelze_precist", "zkontrolovano"];

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await requireSession({
    roles: ["firma"],
    next: `/firma/pruvodce/dokumenty/${id}`,
  });
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const data = await documentForReview(session, id);
  if (!data) notFound();
  const { doc, values, previewUrl, previewText } = data;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-extrabold tracking-display break-words text-foreground sm:text-3xl">
          Zkontrolujte hodnoty
        </h1>
        <p className="text-muted-foreground">
          {docTypeLabels[doc.doc_type]}
          {doc.period_label ? ` · ${doc.period_label}` : ""} ·{" "}
          <span className="break-all">{doc.original_filename}</span>
        </p>
      </div>

      {doc.suspicious_content ? (
        <Alert tone="warning" title="Dokument obsahuje podezřelý text">
          <span className="inline-flex items-start gap-1">
            <ShieldAlert aria-hidden className="sr-only" />
            Je v něm text, který se snažil dávat pokyny automatickému čtení. Ignorovali jsme ho a
            čísla četli jen z účetních údajů. Přesto je prosím porovnejte s dokumentem.
          </span>
        </Alert>
      ) : null}
      {doc.status === "nelze_precist" ? (
        <Alert tone="warning" title="Hodnoty prosím doplňte ručně">
          {doc.status_detail ?? "Dokument se nepodařilo přečíst automaticky."}
        </Alert>
      ) : doc.status_detail ? (
        <Alert tone="info">{doc.status_detail}</Alert>
      ) : null}

      <ReviewWorkspace
        documentId={doc.id}
        values={values}
        editable={EDITABLE_DOC.includes(doc.status)}
        preview={{
          url: previewUrl,
          mime: doc.mime_type,
          text: previewText,
          downloadHref: `/api/dokumenty/${doc.id}/stahnout`,
          pageCount: doc.page_count,
        }}
      />
    </div>
  );
}

export default function ReviewPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <div className="container-page flex max-w-6xl flex-col gap-6 py-8 sm:py-12">
      <Stepper steps={WIZARD_STEPS} current={3} nextHint="Dál: zpět na seznam dokumentů" />
      <Link
        href="/firma/pruvodce/dokumenty"
        className="inline-flex w-fit items-center gap-1 text-sm font-semibold text-primary underline underline-offset-2"
      >
        <ArrowLeft aria-hidden className="size-4" />
        Všechny dokumenty
      </Link>
      <Suspense
        fallback={
          <LoadingRegion label="Načítáme dokument…">
            <div className="grid gap-6 lg:grid-cols-2">
              <Skeleton className="h-96 w-full rounded-lg" />
              <Skeleton className="h-96 w-full rounded-lg" />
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
