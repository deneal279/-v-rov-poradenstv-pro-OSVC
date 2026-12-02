"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

/** Hranice chyb: srozumitelná hláška + hlášení do monitoringu (bez dat z formulářů). */
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    void fetch("/api/chyby", {
      method: "POST",
      keepalive: true,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        message: error.message.slice(0, 300),
        digest: error.digest,
        path: window.location.pathname,
      }),
    }).catch(() => undefined);
  }, [error]);
  return (
    <div className="container-page flex max-w-xl flex-col gap-4 py-16">
      <p className="text-sm font-semibold text-error-700">Něco se pokazilo</p>
      <h1 className="text-3xl font-extrabold tracking-display text-foreground">
        Tohle se nepovedlo
      </h1>
      <p className="text-neutral-700">
        Chybu jsme zaznamenali a podíváme se na ni. Zkuste to prosím znovu – vaše uložená data jsou
        v pořádku.
      </p>
      <div>
        <Button onClick={reset}>Zkusit znovu</Button>
      </div>
    </div>
  );
}
