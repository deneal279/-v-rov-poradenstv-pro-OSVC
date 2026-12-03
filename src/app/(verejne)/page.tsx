import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  Check,
  FileStack,
  Gauge,
  HandCoins,
  Hammer,
  ListChecks,
  Lock,
  Scale,
  ShieldCheck,
  UserRoundCheck,
  X,
} from "lucide-react";
import { routes, site } from "@/config/site";
import { faq, steps } from "@/content/home";
import { articles } from "@/content/clanky";
import { pageMetadata } from "@/lib/seo/metadata";
import { faqLd, howToLd, organizationLd, websiteLd } from "@/lib/seo/structured-data";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Faq } from "@/components/site/faq";
import { JsonLd } from "@/components/site/json-ld";
import { ProductPreview } from "./_components/product-preview";

export const metadata = pageMetadata({
  title: "Kolik vám banka půjčí? Kalkulačka úvěru pro firmy a OSVČ",
  description:
    "Za 15 minut zjistíte, kolik vám banka může půjčit, jaké podklady bude chtít a co vám chybí. Zdarma, bez registrace a bez slibů. Pro malé firmy a OSVČ.",
  path: "/",
  absoluteTitle: true,
});

const audiences = [
  {
    icon: Building2,
    title: "Malé firmy a s.r.o.",
    text: "Potřebujete peníze na stroj, zakázku nebo provozovnu a nechcete týdny posílat bance papíry po kouskách.",
  },
  {
    icon: Hammer,
    title: "Živnostníci (OSVČ)",
    text: "Včetně paušálních výdajů i paušální daně. Vysvětlíme, z čeho banka počítá váš příjem a co doložit.",
  },
  {
    icon: UserRoundCheck,
    title: "Ti, kdo už byli odmítnuti",
    text: "Zjistíte, kde byl nejspíš problém a co udělat jinak, než požádáte znovu.",
  },
];

const deliverables = [
  {
    icon: Gauge,
    title: "Skóre připravenosti",
    text: "Jedno číslo od 0 do 100 a srozumitelné vysvětlení, co pomáhá a co škodí.",
  },
  {
    icon: HandCoins,
    title: "Realistické rozpětí a typ úvěru",
    text: "Kolik si orientačně můžete půjčit a jestli se hodí provozní, investiční úvěr nebo leasing.",
  },
  {
    icon: ListChecks,
    title: "Seznam, co chybí",
    text: "Přesně ty podklady, které banka u vaší firmy a vašeho účelu bude chtít.",
  },
  {
    icon: FileStack,
    title: "Balíček pro banku",
    text: "Přehledné PDF se shrnutím a všemi dokumenty. U každého čísla je vidět, odkud pochází.",
  },
  {
    icon: BadgeCheck,
    title: "Poradce, který to dotáhne",
    text: "Když chcete, případ převezme poradce, vybere vhodné banky a vyjedná nabídky.",
  },
];

export default function HomePage() {
  return (
    <>
      <JsonLd
        data={[
          organizationLd(),
          websiteLd(),
          howToLd({
            name: "Jak zjistit, kolik vám banka může půjčit",
            description: "Tři kroky od orientačního výpočtu po kompletní podklady pro banku.",
            steps: steps.map(({ name, text }) => ({ name, text })),
            totalTime: "PT15M",
          }),
          faqLd(faq),
        ]}
      />

      {/* ---------- HERO ---------- */}
      <section aria-labelledby="hero-title" className="overflow-x-clip bg-surface py-4 sm:py-6">
        <div className="container-page grid gap-4 lg:grid-cols-[1.15fr_1fr] lg:gap-5">
          <div className="flex flex-col gap-6 rounded-xl bg-petrol-600 px-6 py-10 text-primary-foreground sm:px-10 sm:py-14 lg:px-14 lg:py-16">
            <p className="text-sm font-semibold text-petrol-50">Pro malé firmy a OSVČ · zdarma</p>
            <h1
              id="hero-title"
              className="text-[2.25rem] leading-[2.75rem] font-extrabold tracking-display sm:text-5xl sm:leading-[3.5rem] lg:text-[3.5rem] lg:leading-[4rem]"
            >
              Za 15 minut zjistíte, kolik vám banka může půjčit a co vám chybí
            </h1>
            <p className="max-w-xl text-lg leading-8 text-petrol-50">
              Zadáte pár čísel z daňového přiznání a hned uvidíte orientační výši úvěru, skóre
              připravenosti a co bude banka chtít. Bez registrace a bez závazků.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button
                asChild
                size="lg"
                className="h-13 bg-neutral-0 px-7 text-base text-petrol-700 hover:bg-petrol-50 active:bg-petrol-100"
              >
                <Link href={routes.calculator}>
                  Spočítat zdarma <ArrowRight aria-hidden />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="ghost"
                className="h-13 border border-white/35 px-6 text-primary-foreground hover:bg-white/10"
              >
                <Link href="#jak-to-funguje">Jak to funguje</Link>
              </Button>
            </div>
            <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-petrol-50">
              {["Bez registrace", "Kalkulačka nic neukládá", "Žádné sliby, jen fakta"].map(
                (item) => (
                  <li key={item} className="flex items-center gap-1.5">
                    <Check aria-hidden className="size-4 text-petrol-100" />
                    {item}
                  </li>
                ),
              )}
            </ul>
          </div>
          <div className="grid min-w-0 place-items-center rounded-xl bg-petrol-50 px-4 pt-6 pb-10 sm:p-8 sm:pb-12">
            <ProductPreview />
          </div>
        </div>
      </section>

      {/* ---------- JAK TO FUNGUJE ---------- */}
      <section
        id="jak-to-funguje"
        aria-labelledby="jak-title"
        className="scroll-mt-20 py-16 sm:py-24"
      >
        <div className="container-page">
          <div className="max-w-2xl">
            <h2
              id="jak-title"
              className="text-3xl font-extrabold tracking-display text-foreground sm:text-4xl"
            >
              Jak to funguje
            </h2>
            <p className="mt-3 text-lg text-neutral-700">
              Tři kroky od první otázky ke kompletním podkladům.
            </p>
          </div>
          <ol className="mt-10 grid gap-4 md:grid-cols-3">
            {steps.map((step, index) => (
              <li key={step.name}>
                <Card className="flex h-full flex-col gap-3 p-6">
                  <div className="flex items-center justify-between">
                    <span className="grid size-10 place-items-center rounded-full bg-coral-50 text-base font-extrabold text-coral-700 ring-2 ring-coral-500">
                      {index + 1}
                    </span>
                    <span className="text-sm font-medium text-muted-foreground">{step.time}</span>
                  </div>
                  <h3 className="text-xl font-bold tracking-heading text-foreground">
                    {step.name}
                  </h3>
                  <p className="text-[0.9375rem] leading-7 text-neutral-700">{step.text}</p>
                </Card>
              </li>
            ))}
          </ol>
          <div className="mt-8">
            <Button asChild size="lg">
              <Link href={routes.calculator}>
                Začít krokem 1 <ArrowRight aria-hidden />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* ---------- PRO KOHO ---------- */}
      <section
        aria-labelledby="pro-koho-title"
        className="border-y border-border bg-surface py-16 sm:py-24"
      >
        <div className="container-page grid gap-12 lg:grid-cols-[1fr_1.4fr]">
          <div className="flex flex-col gap-4">
            <h2
              id="pro-koho-title"
              className="text-3xl font-extrabold tracking-display text-foreground sm:text-4xl"
            >
              Pro koho to je
            </h2>
            <p className="text-lg text-neutral-700">
              Pro podnikatele, kteří potřebují úvěr na podnikání a chtějí vědět, na čem jsou, dřív
              než půjdou do banky.
            </p>
            <div className="mt-2 rounded-lg border border-border bg-surface-muted p-5">
              <p className="font-semibold text-foreground">Pro koho to není</p>
              <ul className="mt-3 flex flex-col gap-2 text-[0.9375rem] text-neutral-700">
                <li className="flex gap-2">
                  <X aria-hidden className="mt-1 size-4 shrink-0 text-error-700" />
                  Osobní půjčky, rodinné auto, hypotéky na bydlení
                </li>
                <li className="flex gap-2">
                  <X aria-hidden className="mt-1 size-4 shrink-0 text-error-700" />
                  Velké korporace a projektové financování
                </li>
              </ul>
            </div>
          </div>
          <ul className="grid gap-4 sm:grid-cols-3 lg:grid-cols-1">
            {audiences.map(({ icon: Icon, title, text }) => (
              <li key={title}>
                <Card className="flex h-full flex-col gap-3 p-6">
                  <span className="grid size-11 place-items-center rounded-lg bg-primary-soft text-primary">
                    <Icon aria-hidden className="size-5" />
                  </span>
                  <h3 className="text-lg font-bold text-foreground">{title}</h3>
                  <p className="text-[0.9375rem] leading-7 text-neutral-700">{text}</p>
                </Card>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ---------- CO DOSTANETE ---------- */}
      <section aria-labelledby="co-dostanete-title" className="py-16 sm:py-24">
        <div className="container-page">
          <h2
            id="co-dostanete-title"
            className="max-w-2xl text-3xl font-extrabold tracking-display text-foreground sm:text-4xl"
          >
            Co dostanete
          </h2>
          <ul className="mt-10 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {deliverables.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-surface text-primary shadow-sm ring-1 ring-border">
                  <Icon aria-hidden className="size-5" />
                </span>
                <div className="flex flex-col gap-1">
                  <h3 className="text-lg font-bold text-foreground">{title}</h3>
                  <p className="text-[0.9375rem] leading-7 text-neutral-700">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ---------- PŘEHLED BANK ---------- */}
      <section
        aria-labelledby="banky-title"
        className="border-y border-border bg-surface py-16 sm:py-24"
      >
        <div className="container-page grid gap-10 lg:grid-cols-[1fr_1.1fr] lg:items-center">
          <div className="flex flex-col gap-4">
            <p className="text-sm font-bold tracking-wide text-primary uppercase">Novinka</p>
            <h2
              id="banky-title"
              className="text-3xl font-extrabold tracking-display text-foreground sm:text-4xl"
            >
              Kdo půjčuje firmám a za kolik
            </h2>
            <p className="text-lg leading-8 text-neutral-700">
              Přehled bank, leasingu a faktoringu na jednom místě: orientační sazby, od jaké částky
              půjčují, jestli financují OSVČ, jak rychle vyřizují a co o nich víme z praxe.
            </p>
            <ul className="flex flex-col gap-2 text-[1.0625rem] text-neutral-800">
              {[
                "Filtr podle účelu, částky a délky podnikání",
                "Zkušenosti našich poradců – plusy i na co si dát pozor",
                "Pořadí určuje shoda s vaším zadáním a výše sazby",
              ].map((item) => (
                <li key={item} className="flex gap-2.5">
                  <Check aria-hidden className="mt-1 size-5 shrink-0 text-success-700" />
                  {item}
                </li>
              ))}
            </ul>
            <Button asChild variant="secondary" size="lg" className="mt-2 w-full sm:w-fit">
              <Link href={routes.banks}>
                Prohlédnout přehled bank <ArrowRight aria-hidden />
              </Link>
            </Button>
          </div>
          <div aria-hidden className="relative">
            <div className="absolute -inset-4 -z-0 rounded-3xl bg-gradient-to-br from-petrol-100 via-transparent to-coral-100 blur-2xl" />
            <div className="relative flex flex-col gap-3 rounded-2xl border border-border bg-background p-4 shadow-lg sm:p-5">
              <span className="w-fit rounded-full bg-warning-50 px-2.5 py-0.5 text-xs font-semibold text-warning-700">
                Ilustrace
              </span>
              {[
                {
                  i: "BA",
                  n: "Banka A",
                  r: "5,9–7,8 %",
                  t: "Sedí na zadání",
                  c: "bg-petrol-100 text-petrol-800",
                  ok: true,
                },
                {
                  i: "BB",
                  n: "Banka B",
                  r: "6,4–8,9 %",
                  t: "Sedí na zadání",
                  c: "bg-coral-100 text-coral-800",
                  ok: true,
                },
                {
                  i: "LC",
                  n: "Leasing C",
                  r: "7,9–11,5 %",
                  t: "Možná",
                  c: "bg-info-50 text-info-700",
                  ok: false,
                },
              ].map((row) => (
                <div
                  key={row.n}
                  className="flex items-center gap-3 rounded-xl border border-border bg-surface p-3 sm:p-4"
                >
                  <span
                    className={`grid size-10 shrink-0 place-items-center rounded-lg text-sm font-extrabold ${row.c}`}
                  >
                    {row.i}
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="font-bold text-foreground">{row.n}</span>
                    <span
                      className={`w-fit rounded-sm px-1.5 text-xs font-semibold ${row.ok ? "bg-success-50 text-success-700" : "bg-info-50 text-info-700"}`}
                    >
                      {row.t}
                    </span>
                  </div>
                  <div className="flex flex-col items-end">
                    <span className="text-lg font-extrabold text-foreground tabular-nums">
                      {row.r}
                    </span>
                    <span className="text-xs text-muted-foreground">p. a.</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ---------- PROČ ZDARMA ---------- */}
      <section
        id="proc-zdarma"
        aria-labelledby="zdarma-title"
        className="scroll-mt-20 bg-petrol-900 py-16 text-white sm:py-24"
      >
        <div className="container-page grid gap-10 lg:grid-cols-2 lg:items-center">
          <div className="flex flex-col gap-4">
            <h2 id="zdarma-title" className="text-3xl font-extrabold tracking-display sm:text-4xl">
              Proč je to zdarma
            </h2>
            <p className="text-lg leading-8 text-petrol-100">
              Narovinu: kalkulace, příprava podkladů i balíček pro banku jsou pro vás zdarma. Pokud
              se rozhodnete úvěr sjednat přes našeho poradce a banka ho schválí, vyplatí poradci
              provizi. Z ní se služba financuje.
            </p>
          </div>
          <ul className="flex flex-col gap-4 text-[1.0625rem] leading-7">
            {[
              "Za základní službu neplatíte nic, ani když úvěr nakonec nesjednáte.",
              "Poradce je vázaný zástupce finanční skupiny. Kdo to je, uvádíme otevřeně.",
              "Bance nic nepošleme bez vašeho výslovného souhlasu.",
            ].map((item) => (
              <li key={item} className="flex gap-3">
                <Check aria-hidden className="mt-1 size-5 shrink-0 text-petrol-300" />
                <span>{item}</span>
              </li>
            ))}
            <li className="text-sm text-petrol-200">
              [DOPLNIT – přesný model odměny a povinné informace o zprostředkovateli, ověřit s
              právníkem]
            </li>
          </ul>
        </div>
      </section>

      {/* ---------- DŮVĚRA ---------- */}
      <section aria-labelledby="duvera-title" className="py-16 sm:py-24">
        <div className="container-page">
          <h2
            id="duvera-title"
            className="max-w-2xl text-3xl font-extrabold tracking-display text-foreground sm:text-4xl"
          >
            Proč nám můžete věřit
          </h2>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            <Card className="flex flex-col gap-3 p-6">
              <UserRoundCheck aria-hidden className="size-6 text-primary" />
              <h3 className="text-lg font-bold text-foreground">Kdo za tím stojí</h3>
              <p className="text-[0.9375rem] leading-7 text-neutral-700">
                Službu provozuje {site.organization.legalName}. Úvěry sjednává poradce – vázaný
                zástupce {site.organization.financialGroup}, zapsaný v registru České národní banky.
              </p>
              <Link
                href={routes.about}
                className="mt-auto text-sm font-semibold text-primary underline underline-offset-4"
              >
                Kdo jsme
              </Link>
            </Card>
            <Card className="flex flex-col gap-3 p-6">
              <Lock aria-hidden className="size-6 text-primary" />
              <h3 className="text-lg font-bold text-foreground">Bezpečnost dat</h3>
              <p className="text-[0.9375rem] leading-7 text-neutral-700">
                Data ukládáme v EU, dokumenty v šifrovaném soukromém úložišti. Vidíte je jen vy a
                poradce, kterému případ sami předáte. Kdykoli si data stáhnete nebo je smažete.
              </p>
              <Link
                href={routes.privacy}
                className="mt-auto text-sm font-semibold text-primary underline underline-offset-4"
              >
                Ochrana osobních údajů
              </Link>
            </Card>
            <Card className="flex flex-col gap-3 p-6">
              <Scale aria-hidden className="size-6 text-primary" />
              <h3 className="text-lg font-bold text-foreground">Žádné sliby</h3>
              <p className="text-[0.9375rem] leading-7 text-neutral-700">
                Skóre a odhad jsou orientační, nejsou příslibem úvěru ani sazby. Výpočet je pevně
                daný v kódu, umělá inteligence nerozhoduje. O úvěru vždy rozhoduje banka.
              </p>
              <span className="mt-auto inline-flex items-center gap-1.5 text-sm font-semibold text-success-700">
                <ShieldCheck aria-hidden className="size-4" /> Jen podnikatelské úvěry
              </span>
            </Card>
          </div>
        </div>
      </section>

      {/* ---------- FAQ ---------- */}
      <section
        id="caste-dotazy"
        aria-labelledby="faq-title"
        className="scroll-mt-20 border-t border-border bg-surface py-16 sm:py-24"
      >
        <div className="container-page grid gap-10 lg:grid-cols-[1fr_2fr]">
          <div className="flex flex-col gap-4">
            <h2
              id="faq-title"
              className="text-3xl font-extrabold tracking-display text-foreground sm:text-4xl"
            >
              Časté dotazy
            </h2>
            <p className="text-lg text-neutral-700">Podrobněji píšeme v průvodcích:</p>
            <ul className="flex flex-col gap-2">
              {articles.map((article) => (
                <li key={article.slug}>
                  <Link
                    href={`/${article.slug}`}
                    className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline"
                  >
                    <ArrowRight aria-hidden className="size-4" />
                    {article.navLabel}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <Faq items={faq} />
        </div>
      </section>

      {/* ---------- ZÁVĚREČNÉ CTA + sticky na mobilu ---------- */}
      <section aria-labelledby="cta-title" className="py-16 sm:py-24">
        <div className="container-page">
          <div className="flex flex-col items-start gap-6 rounded-xl bg-primary-soft p-8 sm:p-12 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex max-w-xl flex-col gap-2">
              <h2
                id="cta-title"
                className="text-3xl font-extrabold tracking-display text-foreground"
              >
                Zjistěte, na čem jste. Za minutu.
              </h2>
              <p className="text-lg text-neutral-700">
                Bez registrace. Výsledek je orientační a nejde o nabídku úvěru.
              </p>
            </div>
            <Button asChild size="lg" className="h-13 px-7 text-base">
              <Link href={routes.calculator}>
                Spočítat zdarma <ArrowRight aria-hidden />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      <div className="sticky bottom-0 z-20 z-30 reveal-on-scroll border-t border-border bg-surface/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur md:hidden">
        <Button asChild block size="lg">
          <Link href={routes.calculator}>
            Spočítat úvěr zdarma <ArrowRight aria-hidden />
          </Link>
        </Button>
      </div>
    </>
  );
}
