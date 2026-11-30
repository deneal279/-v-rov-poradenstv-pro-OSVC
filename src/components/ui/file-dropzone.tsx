"use client";

import * as React from "react";
import {
  Camera,
  CircleAlert,
  CircleCheck,
  FileText,
  ImageIcon,
  RotateCcw,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDecimal } from "@/lib/format";
import { Button } from "./button";
import { ProgressBar } from "./progress-bar";
import { Spinner } from "./spinner";

export const DEFAULT_ACCEPT = {
  "application/pdf": "PDF",
  "image/jpeg": "JPG",
  "image/png": "PNG",
  "image/heic": "HEIC",
} as const;

export type RejectedFile = { file: File; message: string };

export interface FileDropzoneProps {
  /** MIME typy → zobrazený název. Výchozí PDF, JPG, PNG, HEIC. */
  accept?: Record<string, string>;
  /** [DOPLNIT] finální limit – návrh 20 MB (docs/architecture.md). */
  maxSizeMb?: number;
  multiple?: boolean;
  disabled?: boolean;
  /** Chyba celé zóny (např. „Nahrajte aspoň jeden výpis“). */
  error?: string;
  title?: string;
  /** Záložní kontrola podle přípony, když prohlížeč typ nepozná (CSV bývá bez MIME). Server stejně ověří obsah. */
  acceptExtensions?: string[];
  /** Na mobilu přidá tlačítko „Vyfotit dokument“ (fotoaparát). */
  camera?: boolean;
  onFilesAccepted: (files: File[]) => void;
  onFilesRejected?: (rejected: RejectedFile[]) => void;
  className?: string;
}

function formatSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} kB`;
  return `${formatDecimal(bytes / 1024 / 1024, 1)} MB`;
}

/**
 * Zóna pro nahrání dokumentů. Hlavní ovládání je tlačítko (funguje z klávesnice i na mobilu,
 * kde nabídne i fotoaparát); přetažení souborů je jen vylepšení pro desktop.
 */
export function FileDropzone({
  accept = DEFAULT_ACCEPT,
  maxSizeMb = 20,
  multiple = true,
  disabled = false,
  error,
  title = "Nahrajte dokumenty",
  acceptExtensions = [],
  camera = false,
  onFilesAccepted,
  onFilesRejected,
  className,
}: FileDropzoneProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const cameraRef = React.useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = React.useState(false);
  const [rejected, setRejected] = React.useState<RejectedFile[]>([]);
  const hintId = React.useId();
  const errorId = React.useId();
  const formats = Object.values(accept).join(", ");

  function handleFiles(list: FileList | null) {
    if (!list || list.length === 0) return;
    const files = Array.from(list).slice(0, multiple ? undefined : 1);
    const ok: File[] = [];
    const bad: RejectedFile[] = [];
    for (const file of files) {
      const extension = file.name.toLowerCase().split(".").pop() ?? "";
      if (!(file.type in accept) && !acceptExtensions.includes(extension)) {
        bad.push({ file, message: `Tenhle formát neumíme přečíst. Nahrajte prosím ${formats}.` });
      } else if (file.size > maxSizeMb * 1024 * 1024) {
        bad.push({
          file,
          message: `Soubor má ${formatSize(file.size)}, maximum je ${maxSizeMb} MB. Zkuste ho zmenšit nebo nahrát po částech.`,
        });
      } else {
        ok.push(file);
      }
    }
    setRejected(bad);
    if (ok.length) onFilesAccepted(ok);
    if (bad.length) onFilesRejected?.(bad);
  }

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div
        onDragOver={(event) => {
          if (disabled) return;
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          if (!disabled) handleFiles(event.dataTransfer.files);
        }}
        data-dragging={dragging || undefined}
        className={cn(
          "flex flex-col items-center gap-3 rounded-lg border-2 border-dashed px-4 py-8 text-center transition-colors duration-(--duration-fast)",
          "border-border-strong bg-surface",
          dragging && "border-primary bg-primary-soft",
          error && "border-error-500 bg-error-50",
          disabled && "cursor-not-allowed border-border bg-neutral-50",
        )}
      >
        <span className="grid size-12 place-items-center rounded-full bg-primary-soft text-primary">
          <UploadCloud aria-hidden className="size-6" />
        </span>
        <div className="flex flex-col gap-1">
          <p className="font-bold text-foreground">{title}</p>
          <p id={hintId} className="text-sm text-muted-foreground">
            <span className="hidden md:inline">Přetáhněte soubory sem, nebo je vyberte. </span>
            <span className="md:hidden">Vyfoťte dokument, nebo vyberte soubor. </span>
            {formats}, max. {maxSizeMb} MB.
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          {camera ? (
            <Button
              type="button"
              disabled={disabled}
              className="md:hidden"
              onClick={() => cameraRef.current?.click()}
              aria-describedby={hintId}
            >
              <Camera aria-hidden />
              Vyfotit dokument
            </Button>
          ) : null}
          <Button
            type="button"
            variant="secondary"
            disabled={disabled}
            onClick={() => inputRef.current?.click()}
            aria-describedby={[hintId, error ? errorId : null].filter(Boolean).join(" ")}
          >
            Vybrat soubory
          </Button>
        </div>
        {camera ? (
          <input
            ref={cameraRef}
            type="file"
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            accept="image/jpeg,image/png"
            capture="environment"
            disabled={disabled}
            onChange={(event) => {
              handleFiles(event.target.files);
              event.target.value = "";
            }}
          />
        ) : null}
        <input
          ref={inputRef}
          type="file"
          data-dropzone-input
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          accept={[...Object.keys(accept), ...acceptExtensions.map((e) => `.${e}`)].join(",")}
          multiple={multiple}
          disabled={disabled}
          onChange={(event) => {
            handleFiles(event.target.files);
            event.target.value = "";
          }}
        />
      </div>
      {error ? (
        <p id={errorId} className="flex items-start gap-1.5 text-sm font-medium text-error-700">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      ) : null}
      {rejected.length > 0 ? (
        <ul role="alert" className="flex flex-col gap-1 text-sm text-error-700">
          {rejected.map(({ file, message }) => (
            <li key={file.name + file.size} className="flex items-start gap-1.5">
              <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
              <span>
                <span className="font-semibold">{file.name}:</span> {message}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export type UploadStatus = "uploading" | "processing" | "done" | "error";

export interface UploadItemProps {
  name: string;
  sizeBytes: number;
  mimeType?: string;
  status: UploadStatus;
  /** 0–100 při nahrávání. */
  progress?: number;
  errorMessage?: string;
  onRetry?: () => void;
  onRemove?: () => void;
}

const statusText: Record<UploadStatus, string> = {
  uploading: "Nahráváme…",
  processing: "Čteme dokument…",
  done: "Hotovo",
  error: "Nepodařilo se",
};

/** Řádek nahraného souboru se stavem. */
export function UploadItem({
  name,
  sizeBytes,
  mimeType,
  status,
  progress = 0,
  errorMessage,
  onRetry,
  onRemove,
}: UploadItemProps) {
  const Icon = mimeType?.startsWith("image/") ? ImageIcon : FileText;
  return (
    <li className="flex items-center gap-3 rounded-lg border border-border bg-surface p-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-md bg-neutral-100 text-neutral-600">
        <Icon aria-hidden className="size-5" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-baseline justify-between gap-2">
          <p className="truncate text-sm font-semibold text-foreground">{name}</p>
          <span className="shrink-0 text-xs text-muted-foreground nums">
            {formatSize(sizeBytes)}
          </span>
        </div>
        {status === "uploading" ? (
          <ProgressBar value={progress} label={`Nahrávání souboru ${name}`} />
        ) : null}
        <p
          aria-live="polite"
          className={cn(
            "flex items-center gap-1.5 text-xs font-medium",
            status === "done" && "text-success-700",
            status === "error" && "text-error-700",
            (status === "uploading" || status === "processing") && "text-muted-foreground",
          )}
        >
          {status === "processing" ? <Spinner className="size-3.5" /> : null}
          {status === "done" ? <CircleCheck aria-hidden className="size-3.5" /> : null}
          {status === "error" ? <CircleAlert aria-hidden className="size-3.5" /> : null}
          {status === "error" && errorMessage ? errorMessage : statusText[status]}
          {status === "uploading" ? <span className="nums"> {Math.round(progress)} %</span> : null}
        </p>
      </div>
      <div className="flex shrink-0 gap-1">
        {status === "error" && onRetry ? (
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onRetry}
            aria-label={`Zkusit znovu nahrát ${name}`}
          >
            <RotateCcw aria-hidden />
          </Button>
        ) : null}
        {onRemove ? (
          <Button variant="ghost" size="icon-sm" onClick={onRemove} aria-label={`Odebrat ${name}`}>
            <Trash2 aria-hidden />
          </Button>
        ) : null}
      </div>
    </li>
  );
}
