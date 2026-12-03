import { Suspense } from "react";
import { connection } from "next/server";
import { Info } from "lucide-react";
import { routes } from "@/config/site";
import { isDemo } from "@/server/config";
import { listPublicProviders } from "@/server/services/public-catalog";
import { pageMetadata } from "@/lib/seo/metadata";
import { Alert } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { Breadcrumbs } from "@/components/site/breadcrumbs";
import { CalculatorCta } from "@/components/site/calculator-cta";
import { BankCatalog } from "./_components/bank-catalog";

export const metadata = pageMetadata({
  title: "Banky a financování pro firmy – orientační sazby a zkušenosti",
  description:
    "Přehled bank, leasingových a faktoringových společností pro firmy a OSVČ: orientační sazby, pro koho se hodí, jak rychle vyřizují a zkušenosti našich poradců.",
  path: routes.banks,
});

async function CatalogLoader() {
  await connection();
  const providers = await listPublicProviders();
  return <BankCatalog providers={providers} />;
}

function CatalogSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label="Načítáme přehled">
      <Skeleton className="h-36 w-full rounded-xl" />
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} className="h-64 w-full rounded-xl" />
      ))}
    </div>
  );
}

export default function BanksPage() {
  return (
    <div className="pb-16">
      <div className="border-b border-border bg-surface">
        <div className="container-page flex max-w-5xl flex-col gap-4 py-8 sm:py-12">
          <Breadcrumbs items={[{ name: "Banky", path: routes.banks }]} />
          <h1 className="text-3xl font-extrabold tracking-display text-foreground sm:text-[2.75rem] sm:leading-[3.25rem]">
            Banky a financování pro firmy
          </h1>
          <p className="max-w-3xl text-lg leading-8 text-neutral-700">
            Kdo půjčuje na co, od jaké částky, jak rychle a za kolik zhruba. Vyfiltrujte, co se hodí
            právě vám, a přečtěte si, jaké s jednotlivými poskytovateli máme zkušenosti z praxe.
          </p>
          {isDemo ? (
            <Alert tone="warning" title="Ukázka – smyšlená data">
              Názvy, sazby i zkušenosti jsou vymyšlené, slouží jen k předvedení. Skutečný přehled
              doplní provozovatel. [DOPLNIT s garantem a právníkem]
            </Alert>
          ) : null}
        </div>
      </div>

      <div className="container-page max-w-5xl py-8 sm:py-10">
        <Suspense fallback={<CatalogSkeleton />}>
          <CatalogLoader />
        </Suspense>

        <section
          aria-labelledby="jak-cist"
          className="mt-14 flex flex-col gap-3 rounded-xl border border-border bg-surface p-5 sm:p-6"
        >
          <h2
            id="jak-cist"
            className="flex items-center gap-2 text-xl font-bold tracking-heading text-foreground"
          >
            <Info aria-hidden className="size-5 text-primary" />
            Jak přehled číst
          </h2>
          <ul className="flex list-disc flex-col gap-2 pl-5 text-[1.0625rem] leading-7 text-neutral-800">
            <li>
              <strong>Orientační sazba</strong> je rozpětí, ve kterém se úroky u daného
              poskytovatele podle našich zkušeností obvykle pohybují. Vaše skutečná sazba závisí na
              hospodaření firmy, zajištění a aktuální nabídce – může být i mimo rozpětí.
            </li>
            <li>
              <strong>Zkušenosti poradců</strong> jsou náš pohled z praxe, ne hodnocení klientů ani
              reklama. Neplatí za ně žádný poskytovatel.
            </li>
            <li>
              Přehled není nabídka úvěru ani doporučení konkrétního produktu. O úvěru vždy rozhoduje
              poskytovatel; poradce vám pomůže vybrat a vyjednat podmínky.
            </li>
          </ul>
          <p className="text-sm text-muted-foreground">
            Přehled nemusí obsahovat všechny poskytovatele na trhu. [DOPLNIT právníkem: informace o
            vázaném zastoupení a seznamu zastoupených poskytovatelů]
          </p>
        </section>

        <div className="mt-10">
          <CalculatorCta />
        </div>
      </div>
    </div>
  );
}
