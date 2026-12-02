import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { isDemo } from "@/server/config";
import { requireSession } from "@/server/auth/session";
import { firmState } from "@/server/services/firm";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";
import { Stepper } from "@/components/ui/stepper";
import { WIZARD_STEPS } from "../../_steps";
import { IcoStep } from "./ico-step";

export const metadata: Metadata = { title: "Krok 1: Firma" };

async function Content() {
  const session = await requireSession({ roles: ["firma"], next: "/firma/pruvodce/ico" });
  const state = await firmState(session);
  if (state.company) redirect("/firma/pruvodce/ucel");
  return <IcoStep demo={isDemo} />;
}

export default function IcoPage() {
  return (
    <div className="container-page flex max-w-xl flex-col gap-8 py-8 sm:py-12">
      <Stepper steps={WIZARD_STEPS} current={1} />
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-extrabold tracking-display text-foreground">
          Která firma potřebuje úvěr?
        </h1>
        <p className="text-[1.0625rem] leading-7 text-neutral-700">
          Zadejte IČO a údaje z veřejných registrů doplníme za vás.
        </p>
      </div>
      <Suspense
        fallback={
          <LoadingRegion label="Načítáme…">
            <Skeleton className="h-44 w-full rounded-xl" />
          </LoadingRegion>
        }
      >
        <Content />
      </Suspense>
    </div>
  );
}
