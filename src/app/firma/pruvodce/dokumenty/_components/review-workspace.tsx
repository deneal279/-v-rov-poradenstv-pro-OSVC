"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, ExternalLink, Eye, PencilLine, TriangleAlert } from "lucide-react";
import { parseAmountInput, LOW_CONFIDENCE } from "@/lib/documents/values";
import { formatCzk, formatNumber, formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import type { ReviewValue } from "@/server/services/documents";
import { confirmHighConfidenceAction, decideValueAction, finishReviewAction } from "../actions";

type Preview = {
  url: string;
  mime: string;
  text: string | null;
  downloadHref: string;
  pageCount: number | null;
};

const num = (v: string | null) => (v === null ? null : Number(v));
function display(value: ReviewValue, which: "value" | "ai" = "value") {
  const n = num(which === "value" ? value.value_numeric : value.ai_value_numeric);
  const t = which === "value" ? value.value_text : value.ai_value_text;
  if (value.unit === "text") return t ?? "—";
  if (n === null) return "—";
  return value.unit === "CZK" ? formatCzk(n) : formatNumber(n);
}
const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[\s;]+/g, " ")
    .trim();

const statusLabel: Record<
  ReviewValue["status"],
  { label: string; tone: "neutral" | "success" | "info" | "outline" }
> = {
  navrh: { label: "Čeká na kontrolu", tone: "neutral" },
  potvrzeno: { label: "Potvrzeno", tone: "success" },
  opraveno: { label: "Opraveno vámi", tone: "info" },
  nenalezeno: { label: "V dokumentu není", tone: "outline" },
};

function ValueRow({
  value,
  editable,
  active,
  onShow,
}: {
  value: ReviewValue;
  editable: boolean;
  active: boolean;
  onShow: () => void;
}) {
  const [editing, setEditing] = React.useState(false);
  const [draft, setDraft] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [pending, startTransition] = React.useTransition();
  const confidence = value.confidence === null ? null : Number(value.confidence);
  const low = value.status === "navrh" && confidence !== null && confidence < LOW_CONFIDENCE;
  const inputId = `oprava-${value.id}`;
  const errorId = `${inputId}-chyba`;
  const meta = statusLabel[value.status];

  function save(input: Parameters<typeof decideValueAction>[0]) {
    startTransition(async () => {
      const result = await decideValueAction(input);
      if (result.ok) {
        setEditing(false);
        setError(null);
      } else toast.error(result.error);
    });
  }

  function submitCorrection(e: React.FormEvent) {
    e.preventDefault();
    if (value.unit === "text") {
      if (!draft.trim()) return setError("Vyplňte prosím hodnotu.");
      return save({ action: "correct", valueId: value.id, text: draft.trim(), numeric: null });
    }
    const parsed = parseAmountInput(draft);
    if (parsed === null) return setError("Zadejte číslo, např. 1 250 000 nebo -50 000.");
    save({ action: "correct", valueId: value.id, numeric: parsed, text: null });
  }

  return (
    <li
      data-value={value.field_key}
      data-low-confidence={low || undefined}
      className={cn(
        "flex flex-col gap-2 rounded-lg border p-4 transition-colors",
        low ? "border-warning-200 bg-warning-50" : "border-border bg-surface",
        active && "ring-2 ring-primary",
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
        <p className="text-sm font-medium text-muted-foreground">{value.label}</p>
        <Badge tone={meta.tone}>{meta.label}</Badge>
      </div>
      <p className="text-2xl font-bold tracking-heading text-foreground nums">{display(value)}</p>
      {value.status === "opraveno" &&
      (value.ai_value_numeric !== null || value.ai_value_text !== null) ? (
        <p className="text-xs text-muted-foreground nums">
          Aplikace přečetla: {display(value, "ai")}
        </p>
      ) : null}

      {value.source_quote ? (
        <div className="flex flex-col gap-1 text-sm">
          <button
            type="button"
            onClick={onShow}
            className="flex w-fit items-center gap-1 text-left text-xs font-medium text-muted-foreground underline decoration-neutral-300 underline-offset-2 hover:text-foreground"
          >
            <Eye aria-hidden className="size-3.5" />Z dokumentu
            {value.source_page ? `, strana ${value.source_page}` : ""} – ukázat
          </button>
          <q className="text-xs text-neutral-700 italic">{value.source_quote}</q>
        </div>
      ) : null}

      {low ? (
        <p className="flex items-start gap-1.5 text-sm font-medium text-warning-700">
          <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          Tady si nejsme jistí ({formatPercent(confidence ?? 0, 0)}). Porovnejte prosím s
          dokumentem.
        </p>
      ) : null}

      {editable && editing ? (
        <form onSubmit={submitCorrection} className="flex flex-col gap-2" noValidate>
          <label htmlFor={inputId} className="text-sm font-medium text-foreground">
            Správná hodnota{value.unit === "CZK" ? " v Kč" : ""}
          </label>
          <Input
            id={inputId}
            autoFocus
            inputMode={value.unit === "text" ? "text" : "decimal"}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
          />
          {error ? (
            <p id={errorId} className="text-sm font-medium text-error-700">
              {error}
            </p>
          ) : null}
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={pending}>
              Uložit
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(false)}>
              Zrušit
            </Button>
          </div>
        </form>
      ) : editable ? (
        <div className="flex flex-wrap gap-2">
          {value.status === "navrh" ? (
            <Button
              size="sm"
              disabled={pending}
              onClick={() => save({ action: "confirm", valueId: value.id })}
              aria-label={`Sedí: ${value.label}`}
            >
              <Check aria-hidden />
              Sedí
            </Button>
          ) : null}
          <Button
            size="sm"
            variant="secondary"
            disabled={pending}
            onClick={() => {
              setDraft(
                value.unit === "text"
                  ? (value.value_text ?? "")
                  : value.value_numeric === null
                    ? ""
                    : formatNumber(Number(value.value_numeric)),
              );
              setEditing(true);
            }}
            aria-label={`${value.status === "nenalezeno" ? "Doplnit" : "Opravit"}: ${value.label}`}
          >
            <PencilLine aria-hidden />
            {value.status === "nenalezeno" ? "Doplnit" : "Opravit"}
          </Button>
        </div>
      ) : null}
    </li>
  );
}

function PreviewPane({
  preview,
  activeQuote,
  activePage,
}: {
  preview: Preview;
  activeQuote: string | null;
  activePage: number | null;
}) {
  const rowRef = React.useRef<HTMLTableRowElement>(null);
  React.useEffect(() => {
    rowRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [activeQuote]);

  if (preview.text !== null) {
    const rows = preview.text.split(/\r?\n/).filter((l) => l.trim());
    const target = activeQuote ? norm(activeQuote).slice(0, 60) : null;
    const hitIndex = target === null ? -1 : rows.findIndex((line) => norm(line).includes(target));
    return (
      <div
        className="max-h-[70vh] overflow-auto rounded-lg border border-border bg-surface"
        tabIndex={0}
        role="region"
        aria-label="Náhled dokumentu"
      >
        <table className="w-full text-left text-xs">
          <tbody>
            {rows.map((line, i) => {
              const hit = i === hitIndex;
              return (
                <tr
                  key={i}
                  ref={hit ? rowRef : undefined}
                  className={cn(
                    "border-b border-border last:border-0",
                    hit && "bg-warning-50 outline-2 -outline-offset-2 outline-warning-500",
                  )}
                >
                  {line.split(";").map((cell, j) => (
                    <td key={j} className="px-2 py-1.5 whitespace-nowrap text-neutral-800 nums">
                      {hit && j === 0 ? (
                        <mark className="bg-transparent font-bold">{cell}</mark>
                      ) : (
                        cell
                      )}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }

  const quoteBox = activeQuote ? (
    <p className="rounded-md bg-warning-50 p-3 text-sm text-foreground">
      <span className="font-semibold">
        Hledejte{activePage ? ` na straně ${activePage}` : ""}:{" "}
      </span>
      <mark className="bg-warning-200 px-1 text-foreground">{activeQuote}</mark>
    </p>
  ) : (
    <p className="text-sm text-muted-foreground">
      Klikněte u hodnoty na „ukázat“ a zvýrazníme, kde v dokumentu je.
    </p>
  );

  return (
    <div className="flex flex-col gap-3">
      {quoteBox}
      {preview.mime.startsWith("image/") ? (
        // eslint-disable-next-line @next/next/no-img-element -- soukromý soubor přes krátkodobý podepsaný odkaz
        <img
          src={preview.url}
          alt="Náhled nahraného dokumentu"
          className="w-full rounded-lg border border-border"
        />
      ) : (
        <iframe
          title="Náhled dokumentu"
          src={`${preview.url}#page=${activePage ?? 1}`}
          className="hidden h-[70vh] w-full rounded-lg border border-border bg-neutral-50 lg:block"
        />
      )}
      <a
        href={preview.downloadHref}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex w-fit items-center gap-1 text-sm font-semibold text-primary underline underline-offset-2"
      >
        Otevřít celý dokument <ExternalLink aria-hidden className="size-3.5" />
        <span className="sr-only">(otevře se v novém okně)</span>
      </a>
    </div>
  );
}

export function ReviewWorkspace({
  documentId,
  values,
  preview,
  editable,
}: {
  documentId: string;
  values: ReviewValue[];
  preview: Preview;
  editable: boolean;
}) {
  const router = useRouter();
  const [active, setActive] = React.useState<string | null>(null);
  const [pending, startTransition] = React.useTransition();
  const activeValue = values.find((v) => v.id === active) ?? null;
  const pendingCount = values.filter((v) => v.status === "navrh").length;
  const highCount = values.filter(
    (v) => v.status === "navrh" && Number(v.confidence ?? 0) >= LOW_CONFIDENCE,
  ).length;
  const decided = values.filter((v) => v.status === "potvrzeno" || v.status === "opraveno").length;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
      <section aria-labelledby="hodnoty" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="hodnoty" className="text-lg font-bold tracking-heading text-foreground">
            Přečtené hodnoty{" "}
            <InfoTooltip term="Proč to kontrolovat?">
              Čísla čte počítač a může se splést. Do výpočtu použijeme jen hodnoty, které potvrdíte
              nebo opravíte.
            </InfoTooltip>
          </h2>
          <p className="text-sm text-muted-foreground nums" aria-live="polite">
            Potvrzeno {decided} z{" "}
            {
              values.filter(
                (v) =>
                  v.status !== "nenalezeno" || v.value_numeric !== null || v.value_text !== null,
              ).length
            }
          </p>
        </div>
        {values.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            U tohoto typu dokumentu žádná čísla nečteme. Stačí, že je nahraný.
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {values.map((v) => (
              <ValueRow
                key={v.id}
                value={v}
                editable={editable}
                active={v.id === active}
                onShow={() => setActive(v.id)}
              />
            ))}
          </ul>
        )}
        {editable && highCount > 1 ? (
          <Button
            variant="secondary"
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                const result = await confirmHighConfidenceAction(documentId);
                if (result.ok) toast.success(result.message ?? "Potvrzeno");
                else toast.error(result.error);
              })
            }
          >
            Potvrdit všech {highCount} hodnot bez žlutého označení
          </Button>
        ) : null}
      </section>

      <section aria-label="Dokument" className="flex flex-col gap-3 lg:sticky lg:top-20">
        <h2 className="text-lg font-bold tracking-heading text-foreground">Dokument</h2>
        <PreviewPane
          preview={preview}
          activeQuote={activeValue?.source_quote ?? null}
          activePage={activeValue?.source_page ?? null}
        />
      </section>

      {editable ? (
        <div className="sticky bottom-0 z-20 -mx-4 flex flex-col gap-2 border-t border-border bg-background/95 px-4 py-4 backdrop-blur lg:static lg:col-span-2 lg:mx-0 lg:border-0 lg:bg-transparent lg:px-0 lg:backdrop-blur-none">
          <Button
            size="lg"
            disabled={pending || pendingCount > 0}
            aria-describedby="hotovo-napoveda"
            onClick={() =>
              startTransition(async () => {
                const result = await finishReviewAction(documentId);
                if (result.ok) {
                  toast.success(result.message ?? "Hotovo");
                  router.push("/firma/pruvodce/dokumenty");
                } else toast.error(result.error);
              })
            }
          >
            Hotovo, hodnoty sedí
          </Button>
          <p id="hotovo-napoveda" className="text-sm text-muted-foreground">
            {pendingCount > 0
              ? `Zbývá potvrdit nebo opravit ${pendingCount} ${pendingCount === 1 ? "hodnotu" : pendingCount < 5 ? "hodnoty" : "hodnot"}.`
              : "Pak se vrátíte na seznam dokumentů."}
          </p>
        </div>
      ) : null}
    </div>
  );
}
