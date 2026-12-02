import { readFileSync } from "node:fs";
import { join } from "node:path";
import Link from "next/link";
import { ArrowRight, Check, MonitorSmartphone, X } from "lucide-react";
import { contrastRatio, parseColorTokens } from "@/lib/design/contrast";
import { formatDecimal } from "@/lib/format";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CASE_STATUSES, CaseStatusBadge } from "@/components/ui/case-status-badge";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { MoneyValue } from "@/components/ui/money-value";
import { LoadingRegion, Skeleton, SkeletonText } from "@/components/ui/skeleton";
import { SourceBadge } from "@/components/ui/source-badge";
import { StatCard } from "@/components/ui/stat-card";
import { Stepper } from "@/components/ui/stepper";
import {
  AlertDemo,
  ButtonDemo,
  CheckboxDemo,
  DataTableDemo,
  DialogDemo,
  EmptyStateDemo,
  FileDropzoneDemo,
  IcoDemo,
  InputDemo,
  MoneyDemo,
  ProgressRingDemo,
  SelectDemo,
  SheetDemo,
  StateCell,
  StateGrid,
  ToastDemo,
} from "./_components/demos";

const tokens = parseColorTokens(readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8"));
const WHITE = "#ffffff";

const sections = [
  ["barvy", "Barvy"],
  ["typografie", "Typografie"],
  ["prostor", "Prostor a tvary"],
  ["pohyb", "Pohyb"],
  ["ton", "Tón textu"],
  ["tlacitka", "Tlačítka"],
  ["formulare", "Formuláře"],
  ["nahravani", "Nahrávání"],
  ["postup", "Postup a skóre"],
  ["data", "Čísla a zdroje"],
  ["zpetna-vazba", "Zpětná vazba"],
  ["prekryvy", "Dialogy"],
  ["tabulka", "Tabulka poradce"],
] as const;

function Section({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="scroll-mt-24 border-t border-border py-12 sm:py-16"
    >
      <div className="mb-8 flex max-w-2xl flex-col gap-2">
        <h2
          id={`${id}-title`}
          className="text-2xl font-bold tracking-heading text-foreground sm:text-3xl"
        >
          {title}
        </h2>
        {description ? <p className="text-base text-muted-foreground">{description}</p> : null}
      </div>
      <div className="flex flex-col gap-10">{children}</div>
    </section>
  );
}

function Sub({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-4">
      <h3 className="text-lg font-bold text-foreground">{title}</h3>
      {children}
    </div>
  );
}

function Swatch({ name }: { name: string }) {
  const hex = tokens[name];
  const onWhite = contrastRatio(hex, WHITE);
  const onDark = contrastRatio(hex, "#161c20");
  return (
    <div className="flex min-w-0 flex-col overflow-hidden rounded-md border border-border bg-surface">
      <div aria-hidden className="h-12" style={{ backgroundColor: hex }} />
      <div className="flex flex-col px-2 py-1.5 text-xs">
        <span className="truncate font-semibold text-foreground">
          {name.replace(/^(\w+)-/, "$1 ")}
        </span>
        <span className="font-mono text-muted-foreground uppercase nums">{hex}</span>
        <span className="text-muted-foreground nums" title="Kontrast vůči bílé / vůči neutral 900">
          {formatDecimal(onWhite, 1)} · {formatDecimal(onDark, 1)}
        </span>
      </div>
    </div>
  );
}

const primaryVariants = [
  {
    name: "A · Petrolej",
    hex: "#0b5c5c",
    soft: "#eef8f7",
    recommended: true,
    why: "Spojuje modrou (důvěra, stabilita) se zelenou (růst). Nepůsobí jako žádná z velkých českých bank a nesplývá se zelenou pro úspěch.",
  },
  {
    name: "B · Inkoustová modrá",
    hex: "#2a39a8",
    soft: "#eef0fc",
    recommended: false,
    why: "Nejsilnější „bankovní“ důvěra, ale snadno zapadne mezi modré banky a fintechy.",
  },
  {
    name: "C · Lesní zelená",
    hex: "#196437",
    soft: "#edf7f0",
    recommended: false,
    why: "Jasně říká „růst a peníze“, ale koliduje se sémantickou barvou úspěchu – hůř se odliší stav „schváleno“.",
  },
];

const typeScale = [
  {
    cls: "text-4xl sm:text-5xl font-extrabold tracking-display",
    name: "Display",
    spec: "40/48 → 56/60 · 700",
    sample: "Kolik si můžete půjčit",
  },
  {
    cls: "text-3xl sm:text-4xl font-extrabold tracking-display",
    name: "H1",
    spec: "30/36 → 40/48 · 700",
    sample: "Výsledek připravenosti",
  },
  {
    cls: "text-2xl sm:text-3xl font-bold tracking-heading",
    name: "H2",
    spec: "24/32 → 30/36 · 700",
    sample: "Co banka bude chtít",
  },
  {
    cls: "text-xl font-bold tracking-heading",
    name: "H3",
    spec: "20/28 · 700",
    sample: "Daňové přiznání za rok 2025",
  },
  {
    cls: "text-lg font-semibold",
    name: "Body L",
    spec: "18/28 · 600",
    sample: "Odhad je orientační a není příslibem úvěru.",
  },
  {
    cls: "text-base",
    name: "Body",
    spec: "16/24 · 400",
    sample: "Příliš žluťoučký kůň úpěl ďábelské ódy. ĚŠČŘŽÝÁÍÉŮÚ ďťň",
  },
  { cls: "text-sm", name: "Small", spec: "14/20 · 400", sample: "Načteno z ARES 30. 11. 2026" },
  {
    cls: "text-xs font-semibold uppercase tracking-wide",
    name: "Overline",
    spec: "12/16 · 600 · verzálky",
    sample: "Krok 2 z 5",
  },
];

const radii = [
  ["xs", "4 px", "rounded-xs"],
  ["sm", "6 px", "rounded-sm"],
  ["md", "10 px", "rounded-md"],
  ["lg", "14 px", "rounded-lg"],
  ["xl", "20 px", "rounded-xl"],
] as const;

const shadows = [
  ["xs", "shadow-xs", "Inputy, karty v klidu"],
  ["sm", "shadow-sm", "Primární tlačítko"],
  ["md", "shadow-md", "Vyzdvižená karta"],
  ["lg", "shadow-lg", "Popover, dialog, toast"],
] as const;

const durations = [
  ["instant", "100 ms", "Změna barvy při stisku"],
  ["fast", "150 ms", "Hover, focus, checkbox"],
  ["base", "200 ms", "Otevření popoveru, dialogu"],
  ["slow", "300 ms", "Sheet, přechod kroků"],
  ["slower", "600 ms", "Vyplnění skóre"],
] as const;

const toneExamples = [
  {
    good: "Nahrajte daňové přiznání za rok 2025. Najdete ho u své účetní nebo v datové schránce.",
    bad: "Nahrajte DPPO včetně příloh dle § 38m ZDP.",
  },
  {
    good: "Tohle IČO neexistuje. Zkontrolujte prosím, jestli se v něm neskrývá překlep.",
    bad: "Chyba validace: neplatný kontrolní součet.",
  },
  {
    good: "Orientačně můžete dosáhnout na 1 200 000 – 1 800 000 Kč. Nejde o příslib úvěru.",
    bad: "Gratulujeme! Máte schválený úvěr až 1,8 mil.!",
  },
  {
    good: "Splátky by vám mohly dělat potíže – banky obvykle chtějí, aby zisk pokryl splátky aspoň 1,2krát.",
    bad: "Vaše DSCR je pod limitem.",
  },
];

export default function DesignSystemPage() {
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-40 border-b border-border bg-surface/90 backdrop-blur">
        <div className="container-page flex h-14 items-center justify-between gap-4">
          <p className="font-bold tracking-heading text-foreground">
            Design systém{" "}
            <Badge tone="primary" className="ml-1 align-middle">
              dev
            </Badge>
          </p>
          <Button asChild size="sm" variant="secondary">
            <Link href="/design/mobil">
              <MonitorSmartphone aria-hidden />
              Náhled mobil + tablet
            </Link>
          </Button>
        </div>
        <nav aria-label="Sekce design systému" className="container-page overflow-x-auto">
          <ul className="flex gap-1 pb-2">
            {sections.map(([id, label]) => (
              <li key={id}>
                <a
                  href={`#${id}`}
                  className="block rounded-sm px-2.5 py-1.5 text-sm font-medium whitespace-nowrap text-muted-foreground hover:bg-neutral-100 hover:text-foreground"
                >
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      <main className="container-page pb-24">
        <div className="flex max-w-3xl flex-col gap-4 py-12 sm:py-16">
          <p className="text-sm font-semibold tracking-wide text-primary uppercase">
            Fáze 2 · Základ
          </p>
          <h1 className="text-4xl font-extrabold tracking-display text-foreground sm:text-5xl">
            Důvěryhodné jako banka, příjemné jako nejlepší fintech.
          </h1>
          <p className="text-lg text-muted-foreground">
            Všechny komponenty ve všech stavech. Stránka existuje jen ve vývoji. Dokumentace je v{" "}
            <code className="font-mono text-base text-foreground">docs/design-system.md</code>,
            tokeny v{" "}
            <code className="font-mono text-base text-foreground">src/app/globals.css</code>.
          </p>
        </div>

        {/* ---------------------------------------------------------------- */}
        <Section
          id="barvy"
          title="Barvy"
          description="Jedna silná primární barva, studená neutrální škála a čtyři sémantické barvy. Čísla pod vzorkem = kontrast vůči bílé a vůči tmavému textu (neutral 900)."
        >
          <Sub title="Primární barva – 3 varianty">
            <div className="grid gap-4 md:grid-cols-3">
              {primaryVariants.map((variant) => (
                <Card key={variant.name} className="flex flex-col gap-4 p-5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-bold text-foreground">{variant.name}</p>
                    {variant.recommended ? <Badge tone="success">Doporučeno</Badge> : null}
                  </div>
                  <div
                    className="flex flex-col gap-3 rounded-md p-4"
                    style={{ backgroundColor: variant.soft }}
                  >
                    <span className="text-sm font-semibold" style={{ color: variant.hex }}>
                      Krok 3 z 5 · Dokumenty
                    </span>
                    <span
                      className="inline-flex h-11 items-center justify-center rounded-md px-4 text-[0.9375rem] font-semibold text-white"
                      style={{ backgroundColor: variant.hex }}
                    >
                      Zobrazit výsledek
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground nums">
                    {variant.hex.toUpperCase()} · bílý text{" "}
                    {formatDecimal(contrastRatio(variant.hex, WHITE), 1)}:1
                  </p>
                  <p className="text-sm text-neutral-700">{variant.why}</p>
                </Card>
              ))}
            </div>
          </Sub>

          <Sub title="Petrolej (primární)">
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-11">
              {[50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map((step) => (
                <Swatch key={step} name={`petrol-${step}`} />
              ))}
            </div>
          </Sub>
          <Sub title="Neutrální">
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-7">
              {[0, 25, 50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map((step) => (
                <Swatch key={step} name={`neutral-${step}`} />
              ))}
            </div>
          </Sub>
          <Sub title="Sémantické">
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {["success", "warning", "error", "info"].map((tone) => (
                <div key={tone} className="grid grid-cols-2 gap-2">
                  {[50, 200, 500, 700].map((step) => (
                    <Swatch key={step} name={`${tone}-${step}`} />
                  ))}
                </div>
              ))}
            </div>
            <p className="text-sm text-muted-foreground">
              700 = text a ikony, 500 = grafy a ikony na bílé (≥ 3:1), 200 = rámeček, 50 = plocha.
              Barva nikdy nenese význam sama – vždy s ikonou nebo textem.
            </p>
          </Sub>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section
          id="typografie"
          title="Typografie"
          description="Manrope – moderní bezpatkové písmo s plnou češtinou, self-hosted přes next/font (35 kB). Částky vždy tabulkovými číslicemi."
        >
          <div className="flex flex-col divide-y divide-border rounded-lg border border-border bg-surface">
            {typeScale.map((t) => (
              <div
                key={t.name}
                className="flex flex-col gap-1 p-4 sm:flex-row sm:items-baseline sm:gap-6"
              >
                <div className="flex shrink-0 flex-col sm:w-44">
                  <span className="text-sm font-bold text-foreground">{t.name}</span>
                  <span className="text-xs text-muted-foreground nums">{t.spec}</span>
                </div>
                <p className={`${t.cls} min-w-0 text-foreground`}>{t.sample}</p>
              </div>
            ))}
          </div>
          <Sub title="Tabulkové číslice">
            <div className="grid gap-4 sm:grid-cols-2">
              <Card className="p-4">
                <p className="mb-2 text-sm font-semibold text-error-700">
                  <X aria-hidden className="mr-1 inline size-4" />
                  Proporcionální (nepoužívat u částek)
                </p>
                <div className="flex flex-col items-end text-lg font-semibold [font-variant-numeric:proportional-nums]">
                  <span>1 111 111 Kč</span>
                  <span>8 888 888 Kč</span>
                  <span> 14 820 Kč</span>
                </div>
              </Card>
              <Card className="p-4">
                <p className="mb-2 text-sm font-semibold text-success-700">
                  <Check aria-hidden className="mr-1 inline size-4" />
                  Tabulkové (třída <code className="font-mono">nums</code>)
                </p>
                <div className="flex flex-col items-end text-lg font-semibold nums">
                  <span>1 111 111 Kč</span>
                  <span>8 888 888 Kč</span>
                  <span>14 820 Kč</span>
                </div>
              </Card>
            </div>
          </Sub>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section
          id="prostor"
          title="Prostor a tvary"
          description="Základní jednotka 4 px. Zaoblení střídmé – sebevědomé, ne bublinkové. Stíny jemné a tónované."
        >
          <Sub title="Mezery (násobky 4 px)">
            <div className="flex flex-col gap-2">
              {[1, 2, 3, 4, 6, 8, 12, 16].map((n) => (
                <div key={n} className="flex items-center gap-3">
                  <span className="w-24 shrink-0 text-sm text-muted-foreground nums">
                    {n} · {n * 4} px
                  </span>
                  <span className="h-3 rounded-xs bg-petrol-300" style={{ width: n * 4 }} />
                </div>
              ))}
            </div>
          </Sub>
          <Sub title="Zaoblení">
            <div className="flex flex-wrap gap-4">
              {radii.map(([name, px, cls]) => (
                <div key={name} className="flex flex-col items-center gap-2">
                  <span className={`size-16 border-2 border-primary bg-primary-soft ${cls}`} />
                  <span className="text-xs text-muted-foreground nums">
                    {name} · {px}
                  </span>
                </div>
              ))}
            </div>
          </Sub>
          <Sub title="Stíny">
            <div className="grid grid-cols-2 gap-6 lg:grid-cols-4">
              {shadows.map(([name, cls, usage]) => (
                <div
                  key={name}
                  className={`flex h-24 flex-col justify-end rounded-lg bg-surface p-3 ${cls}`}
                >
                  <span className="text-sm font-bold text-foreground">{name}</span>
                  <span className="text-xs text-muted-foreground">{usage}</span>
                </div>
              ))}
            </div>
          </Sub>
          <Sub title="Mřížka">
            <p className="text-sm text-muted-foreground">
              4 sloupce na mobilu (mezera 16 px), 8 na tabletu (24 px), 12 na desktopu. Max. šířka
              obsahu 1 200 px, okraje 16 / 24 / 32 px. Formulářové obrazovky max. 560 px.
            </p>
            <div className="grid-page">
              {Array.from({ length: 12 }, (_, i) => (
                <span
                  key={i}
                  className={`h-10 rounded-xs bg-petrol-100 text-center text-xs leading-10 text-petrol-800 nums ${i >= 4 ? "hidden md:block" : ""} ${i >= 8 ? "md:hidden lg:block" : ""}`}
                >
                  {i + 1}
                </span>
              ))}
            </div>
          </Sub>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section
          id="pohyb"
          title="Pohyb"
          description="Pohyb jen tam, kde vysvětluje změnu. Krátké délky, žádné poskakování. Při „omezit pohyb“ v systému se animace vypnou."
        >
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {durations.map(([name, ms, usage]) => (
              <Card key={name} className="group flex flex-col gap-3 p-4">
                <div className="h-2 overflow-hidden rounded-full bg-neutral-100">
                  <span
                    className="block h-full w-1/4 rounded-full bg-primary transition-[width] ease-(--ease-standard) group-hover:w-full"
                    style={{ transitionDuration: `var(--duration-${name})` }}
                  />
                </div>
                <div>
                  <p className="text-sm font-bold text-foreground">
                    {name} · <span className="nums">{ms}</span>
                  </p>
                  <p className="text-xs text-muted-foreground">{usage}</p>
                </div>
              </Card>
            ))}
          </div>
          <p className="text-sm text-muted-foreground">
            Najeďte myší na kartu pro ukázku. Křivky: standard{" "}
            <code className="font-mono">cubic-bezier(0.2, 0, 0, 1)</code>, enter{" "}
            <code className="font-mono">(0, 0, 0.2, 1)</code>, exit{" "}
            <code className="font-mono">(0.4, 0, 1, 1)</code>.
          </p>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section
          id="ton"
          title="Tón textu"
          description="Vykáme – lidsky, krátce, bez úředního tónu. Mluvíme jako zkušený známý z oboru, ne jako banka ani jako kamarád z baru."
        >
          <div className="flex flex-col gap-3">
            {toneExamples.map((example) => (
              <div key={example.good} className="grid gap-3 md:grid-cols-2">
                <Card className="flex gap-3 border-success-200 p-4">
                  <Check aria-hidden className="mt-0.5 size-5 shrink-0 text-success-700" />
                  <p className="text-sm text-foreground">
                    <span className="sr-only">Dobře: </span>
                    {example.good}
                  </p>
                </Card>
                <Card className="flex gap-3 border-error-200 bg-neutral-25 p-4">
                  <X aria-hidden className="mt-0.5 size-5 shrink-0 text-error-700" />
                  <p className="text-sm text-neutral-700">
                    <span className="sr-only">Špatně: </span>
                    {example.bad}
                  </p>
                </Card>
              </div>
            ))}
          </div>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section
          id="tlacitka"
          title="Tlačítka"
          description="Na obrazovce je vždy jen jedno primární tlačítko. Výchozí výška 44 px kvůli dotyku."
        >
          <ButtonDemo />
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section
          id="formulare"
          title="Formuláře"
          description="Popisek vždy nad polem, nápověda pod popiskem, chyba pod polem s ikonou. Povinná pole neoznačujeme – označujeme nepovinná."
        >
          <Sub title="Input">
            <InputDemo />
          </Sub>
          <Sub title="IČO">
            <IcoDemo />
          </Sub>
          <Sub title="Částka v Kč">
            <MoneyDemo />
          </Sub>
          <Sub title="Select">
            <SelectDemo />
          </Sub>
          <Sub title="Checkbox">
            <CheckboxDemo />
          </Sub>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section
          id="nahravani"
          title="Nahrávání dokumentů"
          description="Hlavní ovládání je tlačítko (na mobilu nabídne i fotoaparát), přetažení je bonus pro desktop."
        >
          <FileDropzoneDemo />
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section
          id="postup"
          title="Postup a skóre"
          description="Vždy ukazujeme, kde uživatel je a co ho čeká dál."
        >
          <Sub title="Stepper">
            <div className="flex flex-col gap-8">
              {[1, 3, 5].map((current) => (
                <StateCell key={current} label={`Krok ${current} z 5`}>
                  <Stepper
                    steps={["Firma", "Účel", "Dokumenty", "Výsledek", "Balíček"]}
                    current={current}
                    nextHint={current === 5 ? "Dál: předání poradci" : undefined}
                  />
                </StateCell>
              ))}
            </div>
          </Sub>
          <Sub title="ProgressRing (skóre připravenosti)">
            <ProgressRingDemo />
            <StateCell label="Načítání">
              <LoadingRegion label="Počítáme skóre…">
                <Skeleton className="size-[136px] rounded-full" />
              </LoadingRegion>
            </StateCell>
          </Sub>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section
          id="data"
          title="Čísla a zdroje"
          description="U každého odvozeného čísla ukazujeme, odkud je, a dovolíme ho opravit."
        >
          <Sub title="StatCard">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                label="Tržby 2025"
                value={<MoneyValue value={14_820_000} size="lg" />}
                source={{ source: "document", detail: "Výkaz zisku a ztráty 2025, ř. 1" }}
              />
              <StatCard
                label="Krytí splátek"
                info={
                  <InfoTooltip term="Krytí splátek (DSCR)">
                    Kolikrát váš roční provozní zisk pokryje roční splátky všech úvěrů. Banky
                    obvykle chtějí aspoň 1,2 – tedy aby po zaplacení splátek ještě zbylo.
                  </InfoTooltip>
                }
                value="1,45×"
                hint="Banky obvykle chtějí aspoň 1,2×."
                status="good"
                source={{ source: "document", detail: "Přiznání 2025", needsReview: true }}
              />
              <StatCard
                label="Doba podnikání"
                value="4 roky"
                hint="Některé banky chtějí aspoň 2 roky – to splňujete."
                source={{ source: "registry", detail: "ARES" }}
              />
              <StatCard label="Zadluženost" loading />
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                label="Vlastní kapitál"
                value={<MoneyValue value={-180_000} size="lg" />}
                hint="Záporný kapitál banky vidí nerady. Poradíme, co s tím."
                status="attention"
                source={{ source: "user", detail: "opraveno 30. 11. 2026" }}
              />
              <StatCard
                label="Průměrný měsíční obrat"
                value={<MoneyValue value={1_235_000} size="lg" />}
                source={{ source: "advisor", detail: "Lucie Králová" }}
              />
            </div>
          </Sub>
          <Sub title="MoneyValue">
            <StateGrid>
              <div className="sm:col-span-2 lg:col-span-3">
                <StateCell label="Velikost XL – odhad (rozpětí)">
                  <MoneyValue min={1_200_000} max={1_800_000} size="xl" approximate />
                </StateCell>
              </div>
              <StateCell label="Velikost L">
                <MoneyValue value={1_250_000} size="lg" />
              </StateCell>
              <StateCell label="Velikost M / S, haléře, prázdné">
                <div className="flex flex-col gap-1">
                  <MoneyValue value={14_820_000} />
                  <MoneyValue value={1234.5} size="sm" decimals />
                  <MoneyValue value={null} />
                </div>
              </StateCell>
            </StateGrid>
          </Sub>
          <Sub title="SourceBadge">
            <div className="flex flex-col items-start gap-3">
              <SourceBadge source="document" detail="Daňové přiznání 2025, str. 2" />
              <SourceBadge source="registry" detail="ARES, načteno 30. 11. 2026" />
              <SourceBadge source="user" detail="30. 11. 2026" />
              <SourceBadge source="advisor" detail="Lucie Králová" />
              <SourceBadge source="document" detail="Výpis 10/2026" needsReview />
            </div>
          </Sub>
          <Sub title="InfoTooltip „Co to znamená?“">
            <div className="flex flex-wrap items-center gap-6">
              <span className="inline-flex items-center gap-1.5 text-[0.9375rem] text-foreground">
                Zajištění úvěru
                <InfoTooltip term="Zajištění úvěru">
                  Majetek nebo záruka, o kterou se banka může opřít, kdybyste nesplácel(a). Typicky
                  nemovitost, stroj nebo ručení státní záruční institucí.
                </InfoTooltip>
              </span>
              <InfoTooltip term="Kontokorent" showLabel>
                Povolený záporný zůstatek na firemním účtu. Hodí se na krátkodobé výkyvy v příjmech.
              </InfoTooltip>
            </div>
          </Sub>
          <Sub title="Badge stavů případu">
            <div className="flex flex-wrap gap-2">
              {CASE_STATUSES.map((status) => (
                <CaseStatusBadge key={status} status={status} />
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {(
                ["neutral", "primary", "success", "warning", "error", "info", "outline"] as const
              ).map((tone) => (
                <Badge key={tone} tone={tone}>
                  {tone}
                </Badge>
              ))}
            </div>
          </Sub>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section
          id="zpetna-vazba"
          title="Zpětná vazba"
          description="Alert pro důležité informace na stránce, toast jen pro potvrzení akce."
        >
          <Sub title="Alert">
            <AlertDemo />
          </Sub>
          <Sub title="Toast">
            <ToastDemo />
          </Sub>
          <Sub title="Prázdný stav">
            <EmptyStateDemo />
          </Sub>
          <Sub title="Skeleton">
            <LoadingRegion label="Načítáme případ…" className="grid gap-4 sm:grid-cols-2">
              <Card className="flex flex-col gap-3 p-5">
                <Skeleton className="h-5 w-1/2" />
                <SkeletonText lines={3} />
              </Card>
              <Card className="flex items-center gap-4 p-5">
                <Skeleton className="size-12 shrink-0 rounded-full" />
                <div className="flex flex-1 flex-col gap-2">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-3.5 w-1/3" />
                </div>
              </Card>
            </LoadingRegion>
          </Sub>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section
          id="prekryvy"
          title="Dialogy"
          description="Dialog pro potvrzení, sheet zespodu pro úpravy na mobilu, boční panel pro poradce."
        >
          <Sub title="Dialog">
            <DialogDemo />
          </Sub>
          <Sub title="Sheet">
            <SheetDemo />
          </Sub>
        </Section>

        {/* ---------------------------------------------------------------- */}
        <Section
          id="tabulka"
          title="Tabulka poradce"
          description="Řazení podle sloupců, čísla zarovnaná vpravo. Na mobilu se tabulka mění v karty."
        >
          <DataTableDemo />
        </Section>

        <Alert tone="neutral" title="Co dál">
          Komponenty jsou připravené pro fázi 3. Při změně tokenů spusťte{" "}
          <code className="font-mono">npm test</code> – hlídá kontrast.{" "}
          <Link
            href="#barvy"
            className="inline-flex items-center gap-1 font-semibold text-primary underline underline-offset-4"
          >
            Zpět nahoru <ArrowRight aria-hidden className="size-3.5 -rotate-90" />
          </Link>
        </Alert>
      </main>
    </div>
  );
}
