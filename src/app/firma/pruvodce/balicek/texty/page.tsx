import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireSession } from "@/server/auth/session";
import { ensureTexts, packageContext } from "@/server/services/package";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";
import { Stepper } from "@/components/ui/stepper";
import { WIZARD_STEPS } from "../../../_steps";
import { TextsForm } from "./texts-form";

export const metadata: Metadata = { title: "Texty do balíčku" };

async function Content() {
  const session = await requireSession({ roles: ["firma"], next: "/firma/pruvodce/balicek/texty" });
  const ctx = await packageContext(session);
  if (!ctx) redirect("/firma/pruvodce/vysledek");
  const texts = await ensureTexts(session, ctx);
  return (
    <TextsForm
      key={texts.edited_at ?? "navrh"}
      companySummary={texts.company_summary}
      purposeText={texts.purpose_text}
      draftCompanySummary={texts.draft_company_summary}
      draftPurposeText={texts.draft_purpose_text}
      source={texts.draft_source}
      editable={ctx.kase.status === "vysledek"}
    />
  );
}

export default function TextsPage() {
  return (
    <div className="container-page flex max-w-2xl flex-col gap-6 py-8 sm:py-12">
      <Stepper steps={WIZARD_STEPS} current={5} nextHint="Dál: předání poradci" />
      <Link
        href="/firma/pruvodce/balicek"
        className="inline-flex w-fit items-center gap-1 text-sm font-semibold text-primary underline underline-offset-2"
      >
        <ArrowLeft aria-hidden className="size-4" />
        Balíček
      </Link>
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-extrabold tracking-display text-foreground">
          Představte firmu bance
        </h1>
        <p className="text-muted-foreground">
          Dva krátké texty na začátek balíčku. Připravili jsme návrh, upravte ho svými slovy.
        </p>
      </div>
      <Suspense
        fallback={
          <LoadingRegion label="Připravujeme návrh textů…">
            <Skeleton className="h-48 w-full rounded-lg" />
            <Skeleton className="h-48 w-full rounded-lg" />
          </LoadingRegion>
        }
      >
        <Content />
      </Suspense>
    </div>
  );
}
