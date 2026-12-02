import Link from "next/link";
import { routes, site } from "@/config/site";
import { pageMetadata } from "@/lib/seo/metadata";
import { organizationLd } from "@/lib/seo/structured-data";
import { Alert } from "@/components/ui/alert";
import { Breadcrumbs } from "@/components/site/breadcrumbs";
import { CalculatorCta } from "@/components/site/calculator-cta";
import { JsonLd } from "@/components/site/json-ld";

export const metadata = pageMetadata({
  title: "Kdo jsme",
  description:
    "Kdo za službou stojí, jak spolupracujeme s poradcem a bankami a jak se služba financuje.",
  path: routes.about,
  noindex: site.legalDraft,
});

export default function Page() {
  return (
    <div className="container-page flex max-w-3xl flex-col gap-6 py-8 sm:py-12">
      <JsonLd data={organizationLd()} />
      <Breadcrumbs items={[{ name: "Kdo jsme", path: routes.about }]} />
      <h1 className="text-3xl font-extrabold tracking-display text-foreground sm:text-4xl">
        Kdo jsme
      </h1>
      <Alert tone="warning" title="Šablona – doplní provozovatel">
        Údaje o provozovateli, týmu a zprostředkovateli je potřeba doplnit a ověřit. [DOPLNIT
        právníkem]
      </Alert>
      <p className="text-lg leading-8 text-neutral-700">
        Pomáháme malým firmám a živnostníkům připravit se na podnikatelský úvěr: rychle zjistit, na
        čem jsou, a připravit podklady tak, aby se v nich banka vyznala.
      </p>
      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-bold tracking-heading text-foreground">Provozovatel</h2>
        <dl className="grid gap-x-6 gap-y-2 text-[1.0625rem] text-neutral-800 sm:grid-cols-[12rem_1fr]">
          <dt className="font-semibold text-foreground">Obchodní firma</dt>
          <dd>{site.organization.legalName}</dd>
          <dt className="font-semibold text-foreground">IČO</dt>
          <dd>{site.organization.ico}</dd>
          <dt className="font-semibold text-foreground">Sídlo</dt>
          <dd>{site.organization.address}</dd>
          <dt className="font-semibold text-foreground">Kontakt</dt>
          <dd>{site.organization.email}</dd>
        </dl>
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-bold tracking-heading text-foreground">
          Poradce a zprostředkování
        </h2>
        <p className="text-[1.0625rem] leading-7 text-neutral-800">
          Úvěry sjednává poradce, který je vázaným zástupcem {site.organization.financialGroup}.
          [DOPLNIT – jméno, registrační číslo a odkaz do registru České národní banky, povinné
          informace o zprostředkovateli]
        </p>
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-bold tracking-heading text-foreground">Jak vyděláváme</h2>
        <p className="text-[1.0625rem] leading-7 text-neutral-800">
          Za základní službu neplatíte. Pokud s pomocí poradce úvěr sjednáte, banka mu vyplatí
          provizi. [DOPLNIT – přesný model odměny]
        </p>
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-bold tracking-heading text-foreground">Tým</h2>
        <p className="text-[1.0625rem] leading-7 text-neutral-800">
          [DOPLNIT – lidé za službou, jejich zkušenosti]
        </p>
      </section>
      <p className="text-[1.0625rem] leading-7 text-neutral-800">
        Jak nakládáme s daty, popisujeme v části{" "}
        <Link
          href={routes.privacy}
          className="font-semibold text-primary underline underline-offset-4"
        >
          Ochrana osobních údajů
        </Link>
        .
      </p>
      <CalculatorCta className="mt-4" />
    </div>
  );
}
