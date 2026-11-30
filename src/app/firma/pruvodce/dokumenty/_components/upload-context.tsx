"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import type { DocType } from "@/lib/documents/types";

export type UploadEntry = {
  key: string;
  name: string;
  size: number;
  type: string;
  status: "uploading" | "processing" | "done" | "error";
  progress: number;
  error?: string;
  file: File;
  docType: DocType | null;
};

type Ctx = {
  uploads: UploadEntry[];
  upload: (files: File[], docType?: DocType | null) => void;
  dismiss: (key: string) => void;
  retry: (key: string) => void;
};
const UploadContext = React.createContext<Ctx | null>(null);

export function useUploads() {
  const ctx = React.useContext(UploadContext);
  if (!ctx) throw new Error("UploadProvider chybí");
  return ctx;
}

/** Nahrávání s průběhem (XHR), každý soubor zvlášť, chyby se dají zopakovat. */
export function UploadProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [uploads, setUploads] = React.useState<UploadEntry[]>([]);
  const patch = React.useCallback((key: string, change: Partial<UploadEntry>) => {
    setUploads((list) => list.map((u) => (u.key === key ? { ...u, ...change } : u)));
  }, []);

  const send = React.useCallback(
    (entry: UploadEntry) => {
      const form = new FormData();
      form.append("file", entry.file);
      if (entry.docType) form.append("docType", entry.docType);
      const xhr = new XMLHttpRequest();
      xhr.open("POST", "/api/dokumenty");
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) patch(entry.key, { progress: (e.loaded / e.total) * 100 });
      };
      xhr.onload = () => {
        let body: { ok?: boolean; error?: string } = {};
        try {
          body = JSON.parse(xhr.responseText);
        } catch {
          /* prázdná odpověď */
        }
        if (xhr.status >= 200 && xhr.status < 300 && body.ok) {
          patch(entry.key, { status: "done", progress: 100 });
          router.refresh();
          // Úspěšné položky zmizí – dokument je vidět v seznamu níže.
          setTimeout(() => setUploads((list) => list.filter((u) => u.key !== entry.key)), 1500);
        } else {
          patch(entry.key, {
            status: "error",
            error: body.error ?? "Nahrání se nepovedlo. Zkuste to prosím znovu.",
          });
        }
      };
      xhr.onerror = () =>
        patch(entry.key, {
          status: "error",
          error: "Spojení selhalo. Zkontrolujte internet a zkuste to znovu.",
        });
      xhr.send(form);
    },
    [patch, router],
  );

  const upload = React.useCallback(
    (files: File[], docType: DocType | null = null) => {
      const entries = files.map<UploadEntry>((file) => ({
        key: `${file.name}-${file.size}-${Math.random().toString(36).slice(2)}`,
        name: file.name,
        size: file.size,
        type: file.type,
        status: "uploading",
        progress: 0,
        file,
        docType,
      }));
      setUploads((list) => [...list, ...entries]);
      entries.forEach(send);
    },
    [send],
  );

  const retry = React.useCallback(
    (key: string) => {
      const entry = uploads.find((u) => u.key === key);
      if (!entry) return;
      patch(key, { status: "uploading", progress: 0, error: undefined });
      send(entry);
    },
    [uploads, patch, send],
  );
  const dismiss = React.useCallback(
    (key: string) => setUploads((list) => list.filter((u) => u.key !== key)),
    [],
  );

  return (
    <UploadContext.Provider value={{ uploads, upload, dismiss, retry }}>
      {children}
    </UploadContext.Provider>
  );
}
