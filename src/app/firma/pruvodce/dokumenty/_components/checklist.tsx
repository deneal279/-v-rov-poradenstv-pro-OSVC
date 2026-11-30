"use client";

import * as React from "react";
import { CircleCheck, CircleDashed, CircleMinus, Upload } from "lucide-react";
import type { DocType } from "@/lib/documents/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import type { ChecklistItem } from "@/server/services/documents";
import { setChecklistItemAction } from "../actions";
import { useUploads } from "./upload-context";

const statusMeta = {
  chybi: {
    icon: CircleDashed,
    label: "Chybí",
    tone: "neutral" as const,
    iconClass: "text-neutral-500",
  },
  nahrano: {
    icon: CircleCheck,
    label: "Nahráno",
    tone: "success" as const,
    iconClass: "text-success-700",
  },
  nepotrebuji: {
    icon: CircleMinus,
    label: "Nepotřebuji",
    tone: "outline" as const,
    iconClass: "text-neutral-500",
  },
};

function ItemUpload({ docType, title }: { docType: DocType; title: string }) {
  const { upload } = useUploads();
  const ref = React.useRef<HTMLInputElement>(null);
  return (
    <>
      <Button
        size="sm"
        variant="secondary"
        onClick={() => ref.current?.click()}
        aria-label={`Nahrát: ${title}`}
      >
        <Upload aria-hidden />
        Nahrát
      </Button>
      <input
        ref={ref}
        type="file"
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        accept="application/pdf,image/jpeg,image/png,.csv,text/csv,.xlsx"
        onChange={(e) => {
          if (e.target.files?.length) upload(Array.from(e.target.files), docType);
          e.target.value = "";
        }}
      />
    </>
  );
}

export function Checklist({ items }: { items: ChecklistItem[] }) {
  const [pending, startTransition] = React.useTransition();
  return (
    <ul className="flex flex-col divide-y divide-border">
      {items.map((item) => {
        const meta = statusMeta[item.status];
        const Icon = meta.icon;
        return (
          <li
            key={item.id}
            className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0"
            data-checklist={item.code}
          >
            <div className="flex items-start gap-3">
              <Icon aria-hidden className={`mt-0.5 size-5 shrink-0 ${meta.iconClass}`} />
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <p className="font-semibold text-foreground">
                  {item.title}
                  {!item.required ? (
                    <span className="font-normal text-muted-foreground"> (nepovinné)</span>
                  ) : null}
                </p>
                <details className="group text-sm text-muted-foreground">
                  <summary className="w-fit cursor-pointer font-medium text-primary underline underline-offset-2">
                    Kde to najdu?
                  </summary>
                  <p className="mt-1">{item.help}</p>
                </details>
              </div>
              <Badge tone={meta.tone} className="shrink-0">
                <span className="sr-only">Stav: </span>
                {meta.label}
              </Badge>
            </div>
            {item.status !== "nahrano" ? (
              <div className="flex flex-wrap gap-2 pl-8">
                {item.status === "chybi" ? (
                  <ItemUpload docType={item.doc_type} title={item.title} />
                ) : null}
                {!item.required ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={pending}
                    onClick={() =>
                      startTransition(async () => {
                        const result = await setChecklistItemAction(
                          item.id,
                          item.status !== "nepotrebuji",
                        );
                        if (!result.ok) toast.error(result.error);
                      })
                    }
                  >
                    {item.status === "nepotrebuji" ? "Přece jen nahraji" : "Nepotřebuji"}
                  </Button>
                ) : null}
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
