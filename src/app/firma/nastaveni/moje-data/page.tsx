import type { Metadata } from "next";
import { Suspense } from "react";
import { Download, History, ShieldCheck } from "lucide-react";
import { formatDate, formatDateTime } from "@/lib/format";
import { requireSession } from "@/server/auth/session";
import { consentOverview } from "@/server/services/consents";
import { myDataOverview } from "@/server/services/my-data";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";
import { setConsentAction } from "../../actions";
import { ErasureForm } from "./erasure-form";

export const metadata: Metadata = { title: "Moje data" };

const consentInfo = {
  zpracovani_udaju: {
    label: "Zpracování osobních údajů",
    help: "Nutné pro používání služby. Odvoláním zároveň požádáte o výmaz účtu.",
  },
  predani_poradci: {
    label: "Předání údajů poradci",
    help: "Poradce uvidí vaše údaje, dokumenty a výsledek jen s tímto souhlasem.",
  },
  marketing: {
    label: "Tipy a novinky e-mailem",
    help: "Nepovinné. Můžete kdykoli odvolat.",
  },
} as const;

const requestLabels: Record<string, string> = { export: "Export dat", vymaz: "Výmaz údajů" };
const requestStatus: Record<
  string,
  { label: string; tone: "neutral" | "info" | "success" | "error" }
> = {
  prijato: { label: "Přijato", tone: "info" },
  zpracovava_se: { label: "Zpracovává se", tone: "info" },
  vyrizeno: { label: "Vyřízeno", tone: "success" },
  zamitnuto: { label: "Zamítnuto", tone: "error" },
};
const actionLabels: Record<string, string> = {
  "case.view": "zobrazil(a) případ",
  "cases.update": "upravil(a) případ",
  "cases.insert": "založil(a) případ",
  "companies.insert": "založil(a) firmu",
  "document.view": "zobrazil(a) dokument",
};

async function Content() {
  const session = await requireSession({ roles: ["firma"], next: "/firma/nastaveni/moje-data" });
  const [consents, overview] = await Promise.all([
    consentOverview(session),
    myDataOverview(session),
  ]);
  const erasurePending = overview.requests.some(
    (r) => r.request_type === "vymaz" && (r.status === "prijato" || r.status === "zpracovava_se"),
  );

  return (
    <div className="flex flex-col gap-8">
      <Card className="flex flex-col gap-4 p-5 sm:p-6">
        <h2 className="text-xl font-bold tracking-heading text-foreground">Váš účet</h2>
        <dl className="grid gap-x-6 gap-y-2 text-[0.9375rem] sm:grid-cols-[10rem_1fr]">
          <dt className="text-muted-foreground">Jméno</dt>
          <dd className="text-foreground">{overview.profile?.full_name ?? "—"}</dd>
          <dt className="text-muted-foreground">E-mail</dt>
          <dd className="text-foreground">{overview.profile?.email}</dd>
          <dt className="text-muted-foreground">Telefon</dt>
          <dd className="text-foreground">{overview.profile?.phone ?? "—"}</dd>
          <dt className="text-muted-foreground">Účet založen</dt>
          <dd className="text-foreground">
            {overview.profile ? formatDate(overview.profile.created_at) : "—"}
          </dd>
        </dl>
      </Card>

      <section aria-labelledby="souhlasy" className="flex flex-col gap-4">
        <h2
          id="souhlasy"
          className="flex items-center gap-2 text-xl font-bold tracking-heading text-foreground"
        >
          <ShieldCheck aria-hidden className="size-5 text-primary" /> Souhlasy
        </h2>
        <ul className="flex flex-col gap-3">
          {consents.map((consent) => {
            const info = consentInfo[consent.type];
            const outdated =
              consent.granted &&
              consent.decidedVersion !== null &&
              consent.decidedVersion < consent.version.version;
            return (
              <li key={consent.type}>
                <Card className="flex flex-col gap-3 p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex flex-col gap-1">
                      <p className="font-semibold text-foreground">{info.label}</p>
                      <p className="text-sm text-muted-foreground">{info.help}</p>
                    </div>
                    <Badge tone={consent.granted ? "success" : "neutral"}>
                      {consent.granted ? "Uděleno" : "Neuděleno"}
                    </Badge>
                  </div>
                  {consent.decidedAt ? (
                    <p className="text-xs text-muted-foreground">
                      Naposledy {consent.granted ? "uděleno" : "odvoláno"}{" "}
                      {formatDateTime(consent.decidedAt)} (verze textu {consent.decidedVersion})
                      {outdated ? " · text byl mezitím aktualizován" : ""}
                    </p>
                  ) : null}
                  <details className="text-sm text-neutral-700">
                    <summary className="w-fit cursor-pointer font-medium text-primary">
                      Znění (verze {consent.version.version}) a historie
                    </summary>
                    <p className="mt-2 leading-6">{consent.version.body_md}</p>
                    {consent.history.length ? (
                      <ul className="mt-2 flex flex-col gap-1 text-xs text-muted-foreground">
                        {consent.history.map((h) => (
                          <li key={h.created_at}>
                            {formatDateTime(h.created_at)} – {h.granted ? "uděleno" : "odvoláno"},
                            verze {h.version}
                            {h.ip ? `, IP ${h.ip}` : ""}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </details>
                  <form action={setConsentAction}>
                    <input type="hidden" name="type" value={consent.type} />
                    <input
                      type="hidden"
                      name="granted"
                      value={consent.granted ? "false" : "true"}
                    />
                    <Button
                      type="submit"
                      size="sm"
                      variant={consent.granted ? "secondary" : "soft"}
                    >
                      {consent.granted ? "Odvolat souhlas" : "Udělit souhlas"}
                    </Button>
                  </form>
                </Card>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="export" className="flex flex-col gap-3">
        <h2 id="export" className="text-xl font-bold tracking-heading text-foreground">
          Stáhnout moje data
        </h2>
        <p className="text-[0.9375rem] leading-7 text-neutral-700">
          ZIP se všemi údaji, které o vás vedeme (data.json), a nahranými dokumenty (složka
          soubory).
        </p>
        <Button asChild variant="secondary" className="w-fit">
          <a href="/api/moje-data/export" download>
            <Download aria-hidden /> Stáhnout ZIP
          </a>
        </Button>
      </section>

      <section aria-labelledby="pristupy" className="flex flex-col gap-3">
        <h2
          id="pristupy"
          className="flex items-center gap-2 text-xl font-bold tracking-heading text-foreground"
        >
          <History aria-hidden className="size-5 text-primary" /> Kdo pracoval s vašimi daty
        </h2>
        {overview.access.length ? (
          <ul className="flex flex-col divide-y divide-border rounded-lg border border-border bg-surface text-sm">
            {overview.access.map((a, i) => (
              <li key={i} className="flex flex-wrap justify-between gap-2 px-4 py-3">
                <span className="text-foreground">
                  {a.actor_name ?? "Systém"}{" "}
                  {a.actor_role === "poradce"
                    ? "(poradce)"
                    : a.actor_role === "admin"
                      ? "(admin)"
                      : ""}{" "}
                  {actionLabels[a.action] ?? a.action}
                </span>
                <span className="text-muted-foreground">{formatDateTime(a.created_at)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[0.9375rem] text-muted-foreground">
            Zatím s vašimi daty nikdo jiný nepracoval.
          </p>
        )}
      </section>

      <section aria-labelledby="zadosti" className="flex flex-col gap-3">
        <h2 id="zadosti" className="text-xl font-bold tracking-heading text-foreground">
          Výmaz údajů
        </h2>
        <p className="text-[0.9375rem] leading-7 text-neutral-700">
          Můžete požádat, abychom váš účet a údaje smazali.
        </p>
        <ErasureForm pending={erasurePending} />
        {overview.requests.length ? (
          <ul className="mt-2 flex flex-col gap-2 text-sm">
            {overview.requests.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-2 text-neutral-700">
                <Badge tone={requestStatus[r.status]?.tone ?? "neutral"}>
                  {requestStatus[r.status]?.label ?? r.status}
                </Badge>
                {requestLabels[r.request_type] ?? r.request_type} · {formatDateTime(r.created_at)}
              </li>
            ))}
          </ul>
        ) : null}
      </section>
    </div>
  );
}

export default function MyDataPage() {
  return (
    <div className="container-page flex max-w-2xl flex-col gap-8 py-8 sm:py-12">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-extrabold tracking-display text-foreground">Moje data</h1>
        <p className="text-[1.0625rem] leading-7 text-neutral-700">
          Co o vás vedeme, kdo s tím pracoval a co s tím můžete udělat.
        </p>
      </div>
      <Suspense
        fallback={
          <LoadingRegion label="Načítáme vaše data…" className="flex flex-col gap-4">
            <Skeleton className="h-40 w-full rounded-xl" />
            <Skeleton className="h-64 w-full rounded-xl" />
          </LoadingRegion>
        }
      >
        <Content />
      </Suspense>
    </div>
  );
}
