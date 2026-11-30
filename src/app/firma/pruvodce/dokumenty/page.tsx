import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { CircleDashed, ExternalLink, Upload } from "lucide-react";
import { purposeLabels, type LoanPurpose } from "@/lib/scoring/config";
import { formatCzk } from "@/lib/format";
import { requireSession } from "@/server/auth/session";
import { firmState, type FirmCompany } from "@/server/services/firm";
import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";
import { Stepper } from "@/components/ui/stepper";
import { WIZARD_STEPS } from "../../_steps";

export const metadata: Metadata = { title: "Krok 3: Dokumenty" };

/** Náhled seznamu podkladů podle typu firmy a daňového režimu. [DOPLNIT s garantem] */
function expectedDocuments(company: FirmCompany) {
  if (company.is_natural_person) {
    if (company.tax_regime === "pausalni_dan") {
      return [
        "Výpisy z podnikatelského účtu za posledních 6–12 měsíců",
        "Přehled příjmů z podnikání",
        "Potvrzení o placení paušální daně",
        "Potvrzení o bezdlužnosti (FÚ, sociální, zdravotní)",
      ];
    }
    return [
      "Daňová přiznání za poslední 2 roky",
      "Přehledy pro sociální a zdravotní pojišťovnu",
      "Výpisy z podnikatelského účtu za posledních 6 měsíců",
      "Potvrzení o bezdlužnosti (FÚ, sociální, zdravotní)",
    ];
  }
  return [
    "Účetní závěrky (rozvaha, výsledovka) za poslední 2 roky",
    "Daňová přiznání k dani z příjmů právnických osob",
    "Průběžné výsledky za letošní rok",
    "Výpisy z podnikatelských účtů za posledních 6 měsíců",
    "Potvrzení o bezdlužnosti (FÚ, sociální, zdravotní)",
  ];
}

async function Content() {
  const session = await requireSession({ roles: ["firma"], next: "/firma/pruvodce/dokumenty" });
  const state = await firmState(session);
  if (!state.company) redirect("/firma/pruvodce/ico");
  if (state.activeCase?.consumer_purpose_flag) redirect("/firma/pruvodce/posouzeni");
  if (!state.activeCase?.purpose_category) redirect("/firma/pruvodce/ucel");
  const c = state.activeCase;
  const company = state.company;
  const collection = company.registry_data?.collection;
  return (
    <div className="flex flex-col gap-6">
      <Alert tone="success" title="Údaje máme uložené">
        {purposeLabels[c.purpose_category as LoanPurpose]}
        {c.requested_amount ? `, ${formatCzk(Number(c.requested_amount))}` : ""}.
      </Alert>
      <Card className="flex flex-col gap-4 p-5 sm:p-6">
        <h2 className="text-lg font-bold tracking-heading text-foreground">Co budeme potřebovat</h2>
        <ul className="flex flex-col gap-2">
          {expectedDocuments(company).map((doc) => (
            <li key={doc} className="flex items-start gap-2 text-[0.9375rem] text-foreground">
              <CircleDashed aria-hidden className="mt-0.5 size-4 shrink-0 text-neutral-500" />
              {doc}
            </li>
          ))}
        </ul>
        {collection?.applicable && collection.searchUrl ? (
          <a
            href={collection.searchUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex w-fit items-center gap-1 text-sm font-semibold text-primary underline underline-offset-2"
          >
            Účetní závěrky najdete ve sbírce listin{" "}
            <ExternalLink aria-hidden className="size-3.5" />
          </a>
        ) : null}
      </Card>
      <EmptyState
        icon={Upload}
        title="Nahrávání dokumentů připravujeme"
        description="V další fázi sem nahrajete dokumenty z mobilu i počítače a aplikace z nich přečte čísla."
      />
    </div>
  );
}

export default function DocumentsPage() {
  return (
    <div className="container-page flex max-w-xl flex-col gap-8 py-8 sm:py-12">
      <Stepper steps={WIZARD_STEPS} current={3} />
      <h1 className="text-3xl font-bold tracking-display text-foreground">Podklady pro banku</h1>
      <Suspense
        fallback={
          <LoadingRegion label="Načítáme…">
            <Skeleton className="h-64 w-full rounded-xl" />
          </LoadingRegion>
        }
      >
        <Content />
      </Suspense>
    </div>
  );
}
