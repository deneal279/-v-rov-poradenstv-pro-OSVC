"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CircleAlert, FileText, ImageIcon, ShieldAlert, Sheet, Trash2 } from "lucide-react";
import { docTypeLabels, DOC_TYPES, type DocType } from "@/lib/documents/types";
import { formatDecimal } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import type { DocumentListItem } from "@/server/services/documents";
import { changeDocTypeAction, deleteDocumentAction } from "../actions";

const statusMeta: Record<
  DocumentListItem["status"],
  { label: string; tone: "neutral" | "info" | "warning" | "success" | "error" }
> = {
  nahrano: { label: "Ve frontě", tone: "neutral" },
  zpracovava_se: { label: "Čteme dokument…", tone: "info" },
  ke_kontrole: { label: "Ke kontrole", tone: "warning" },
  zkontrolovano: { label: "Zkontrolováno", tone: "success" },
  nelze_precist: { label: "Doplňte ručně", tone: "warning" },
  chyba: { label: "Nepodařilo se", tone: "error" },
};

const busy = (d: DocumentListItem) => d.status === "nahrano" || d.status === "zpracovava_se";

function size(bytes: number) {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} kB`
    : `${formatDecimal(bytes / 1024 / 1024, 1)} MB`;
}

/** Dokud se něco čte, obnovujeme stránku (stav úlohy na pozadí). */
function usePolling(active: boolean) {
  const router = useRouter();
  React.useEffect(() => {
    if (!active) return;
    const id = setInterval(() => router.refresh(), 2000);
    return () => clearInterval(id);
  }, [active, router]);
}

export function DocumentList({
  documents,
  editable,
}: {
  documents: DocumentListItem[];
  editable: boolean;
}) {
  usePolling(documents.some(busy));
  const [pending, startTransition] = React.useTransition();
  const [toDelete, setToDelete] = React.useState<DocumentListItem | null>(null);

  function changeType(doc: DocumentListItem, docType: DocType) {
    startTransition(async () => {
      const result = await changeDocTypeAction(doc.id, docType);
      if (result.ok) toast.success(result.message ?? "Uloženo");
      else toast.error(result.error);
    });
  }

  return (
    <>
      <ul className="flex flex-col gap-3" aria-label="Nahrané dokumenty">
        {documents.map((doc) => {
          const meta = statusMeta[doc.status];
          const Icon = doc.mime_type.startsWith("image/")
            ? ImageIcon
            : doc.mime_type === "application/pdf"
              ? FileText
              : Sheet;
          const selectId = `typ-${doc.id}`;
          const needsReview = doc.status === "ke_kontrole" || doc.status === "nelze_precist";
          return (
            <li
              key={doc.id}
              className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4"
              data-document={doc.original_filename}
            >
              <div className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-md bg-neutral-100 text-neutral-600">
                  <Icon aria-hidden className="size-5" />
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <p className="truncate font-semibold text-foreground">{doc.original_filename}</p>
                  <p className="text-xs text-muted-foreground nums">
                    {size(doc.size_bytes)}
                    {doc.period_label ? ` · období ${doc.period_label}` : ""}
                  </p>
                </div>
                <Badge tone={meta.tone} className="shrink-0" aria-live="polite">
                  {busy(doc) ? <Spinner className="size-3.5" /> : null}
                  {meta.label}
                </Badge>
              </div>

              {doc.suspicious_content ? (
                <p className="flex items-start gap-1.5 rounded-md bg-warning-50 p-2 text-sm text-warning-700">
                  <ShieldAlert aria-hidden className="mt-0.5 size-4 shrink-0" />V dokumentu je text,
                  který se snažil řídit automatické čtení. Ignorovali jsme ho – hodnoty prosím
                  zkontrolujte pečlivě.
                </p>
              ) : null}
              {doc.status === "chyba" && doc.status_detail ? (
                <p className="flex items-start gap-1.5 text-sm text-error-700">
                  <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
                  {doc.status_detail}
                </p>
              ) : null}

              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="flex flex-1 flex-col gap-1">
                  <label htmlFor={selectId} className="text-sm font-medium text-foreground">
                    Typ dokumentu
                    {doc.doc_type_source === "ai" && !busy(doc) ? (
                      <span className="font-normal text-muted-foreground">
                        {" "}
                        · odhad aplikace, můžete změnit
                      </span>
                    ) : null}
                  </label>
                  <select
                    id={selectId}
                    value={doc.doc_type}
                    disabled={!editable || pending || busy(doc)}
                    onChange={(e) => changeType(doc, e.target.value as DocType)}
                    className="h-11 rounded-md border border-border-strong bg-surface px-3 text-[0.9375rem] text-foreground focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none disabled:opacity-60"
                  >
                    {DOC_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {docTypeLabels[t]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex gap-2">
                  {!busy(doc) && doc.status !== "chyba" ? (
                    <Link
                      href={`/firma/pruvodce/dokumenty/${doc.id}`}
                      className={cn(
                        buttonVariants({ variant: needsReview ? "primary" : "secondary" }),
                        "flex-1 sm:flex-none",
                      )}
                    >
                      {needsReview
                        ? doc.values_pending
                          ? `Zkontrolovat (${doc.values_pending})`
                          : "Zkontrolovat"
                        : "Zobrazit"}
                    </Link>
                  ) : null}
                  {editable ? (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Smazat ${doc.original_filename}`}
                      onClick={() => setToDelete(doc)}
                    >
                      <Trash2 aria-hidden />
                    </Button>
                  ) : null}
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <Dialog open={toDelete !== null} onOpenChange={(open) => !open && setToDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Smazat dokument?</DialogTitle>
            <DialogDescription>
              Soubor {toDelete?.original_filename} i hodnoty z něj trvale smažeme. Tuto akci nejde
              vrátit.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="secondary">Ponechat</Button>
            </DialogClose>
            <Button
              variant="destructive"
              disabled={pending}
              onClick={() => {
                const doc = toDelete;
                if (!doc) return;
                startTransition(async () => {
                  const result = await deleteDocumentAction(doc.id);
                  setToDelete(null);
                  if (result.ok) toast.success(result.message ?? "Smazáno");
                  else toast.error(result.error);
                });
              }}
            >
              Smazat
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
