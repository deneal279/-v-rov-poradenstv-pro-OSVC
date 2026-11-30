"use client";

import * as React from "react";
import { Smartphone } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { startTotpEnrollmentAction, type EnrollState } from "../../actions";
import { TotpForm } from "../../_components/totp-form";

export function TotpEnrollment({ next }: { next: string }) {
  const [state, setState] = React.useState<EnrollState | null>(null);
  const [pending, startTransition] = React.useTransition();

  if (!state?.secret) {
    return (
      <div className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5 shadow-sm sm:p-6">
        <p className="flex items-start gap-3 text-[0.9375rem] leading-6 text-neutral-700">
          <Smartphone aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
          Budete potřebovat ověřovací aplikaci v mobilu, například Google Authenticator, Microsoft
          Authenticator nebo 1Password.
        </p>
        {state?.error ? (
          <Alert tone="error" announce="assertive">
            {state.error}
          </Alert>
        ) : null}
        <Button
          size="lg"
          block
          loading={pending}
          onClick={() => startTransition(async () => setState(await startTotpEnrollmentAction()))}
        >
          Začít nastavení
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5 rounded-xl border border-border bg-surface p-5 shadow-sm sm:p-6">
      <ol className="flex list-decimal flex-col gap-2 pl-5 text-[0.9375rem] leading-6 text-neutral-700">
        <li>V aplikaci zvolte přidání účtu a naskenujte QR kód.</li>
        <li>Zadejte 6místný kód, který vám aplikace ukáže.</li>
      </ol>
      <div
        className="mx-auto rounded-lg border border-border p-2"
        role="img"
        aria-label="QR kód pro ověřovací aplikaci"
        dangerouslySetInnerHTML={{ __html: state.qrSvg ?? "" }}
      />
      <details className="text-sm text-neutral-700">
        <summary className="cursor-pointer font-medium text-primary">
          Nejde naskenovat? Zadejte klíč ručně
        </summary>
        <code className="mt-2 block rounded-md bg-neutral-100 p-2 font-mono break-all text-foreground">
          {state.secret}
        </code>
      </details>
      <TotpForm next={next} factorId={state.factorId} submitLabel="Dokončit nastavení" />
    </div>
  );
}
