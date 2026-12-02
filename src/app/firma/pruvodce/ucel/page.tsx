import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { LOAN_PURPOSES, type LoanPurpose } from "@/lib/scoring/config";
import { requireSession } from "@/server/auth/session";
import { firmState } from "@/server/services/firm";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";
import { Stepper } from "@/components/ui/stepper";
import { WIZARD_STEPS } from "../../_steps";
import { PurposeForm } from "./purpose-form";

export const metadata: Metadata = { title: "Krok 2: Účel" };

async function Content() {
  const session = await requireSession({ roles: ["firma"], next: "/firma/pruvodce/ucel" });
  const state = await firmState(session);
  if (!state.company) redirect("/firma/pruvodce/ico");
  if (state.activeCase?.consumer_purpose_flag) redirect("/firma/pruvodce/posouzeni");
  const c = state.activeCase;
  const calc = c?.calculator_input as { purpose?: string } | null;
  const purpose = (c?.purpose_category ?? calc?.purpose ?? "") as LoanPurpose | "";
  return (
    <>
      <p className="-mt-4 text-[1.0625rem] text-neutral-700">
        Pro <strong className="text-foreground">{state.company.name}</strong>. Podle účelu
        doporučíme typ úvěru a seznam podkladů.
      </p>
      <PurposeForm
        defaults={{
          purpose: LOAN_PURPOSES.includes(purpose as LoanPurpose) ? purpose : "",
          description: c?.purpose_description ?? "",
          amount: c?.requested_amount ? Number(c.requested_amount) : null,
        }}
      />
    </>
  );
}

export default function PurposePage() {
  return (
    <div className="container-page flex max-w-xl flex-col gap-8 py-8 sm:py-12">
      <Stepper steps={WIZARD_STEPS} current={2} />
      <h1 className="text-3xl font-extrabold tracking-display text-foreground">
        Na co a kolik potřebujete?
      </h1>
      <Suspense
        fallback={
          <LoadingRegion label="Načítáme…">
            <Skeleton className="h-80 w-full rounded-xl" />
          </LoadingRegion>
        }
      >
        <Content />
      </Suspense>
    </div>
  );
}
