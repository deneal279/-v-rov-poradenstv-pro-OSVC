"use client";

import * as React from "react";
import { ArrowRight, FileStack, FolderOpen, Inbox, Plus, Search } from "lucide-react";
import { validateIco } from "@/lib/ico";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { CaseStatusBadge, type CaseStatus } from "@/components/ui/case-status-badge";
import { Checkbox, CheckboxField } from "@/components/ui/checkbox";
import { createDataTableColumns, DataTable } from "@/components/ui/data-table";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { FileDropzone, UploadItem, type UploadItemProps } from "@/components/ui/file-dropzone";
import { IcoInput } from "@/components/ui/ico-input";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { Input } from "@/components/ui/input";
import { MoneyInput } from "@/components/ui/money-input";
import { MoneyValue } from "@/components/ui/money-value";
import { ProgressRing } from "@/components/ui/progress-ring";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";

/* ------------------------------------------------------------------ */
/* Pomocné rozvržení ukázek                                            */
/* ------------------------------------------------------------------ */

export function StateLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
      {children}
    </p>
  );
}

export function StateGrid({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn("grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-3", className)}
    >
      {children}
    </div>
  );
}

export function StateCell({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <StateLabel>{label}</StateLabel>
      {children}
    </div>
  );
}

/** Simulace stavů, které nejde v ukázce vynutit (hover, focus). */
const simulate = {
  focusOutline: "outline-2 outline-offset-2 outline-ring outline",
  inputFocus: "border-ring shadow-(--shadow-focus)",
  inputHover: "border-neutral-500",
};

/* ------------------------------------------------------------------ */
/* Tlačítka                                                            */
/* ------------------------------------------------------------------ */

const buttonVariantsList = [
  { variant: "primary", label: "Primární", hover: "bg-primary-hover" },
  { variant: "secondary", label: "Sekundární", hover: "border-neutral-400 bg-neutral-50" },
  { variant: "soft", label: "Jemné", hover: "bg-petrol-100" },
  { variant: "ghost", label: "Ghost", hover: "bg-neutral-100" },
  { variant: "destructive", label: "Destruktivní", hover: "bg-[#9a1f18]" },
  { variant: "link", label: "Odkaz", hover: "decoration-primary" },
] as const;

export function ButtonDemo() {
  return (
    <div className="flex flex-col gap-8">
      {buttonVariantsList.map(({ variant, label, hover }) => (
        <div key={variant} className="flex flex-col gap-3">
          <h4 className="text-sm font-bold text-foreground">{label}</h4>
          <div className="flex flex-wrap items-end gap-x-5 gap-y-4">
            <StateCell label="Výchozí">
              <Button variant={variant}>Pokračovat</Button>
            </StateCell>
            <StateCell label="Hover (simulace)">
              <Button variant={variant} className={hover} tabIndex={-1}>
                Pokračovat
              </Button>
            </StateCell>
            <StateCell label="Focus (simulace)">
              <Button variant={variant} className={simulate.focusOutline} tabIndex={-1}>
                Pokračovat
              </Button>
            </StateCell>
            <StateCell label="Disabled">
              <Button variant={variant} disabled>
                Pokračovat
              </Button>
            </StateCell>
            {variant !== "link" ? (
              <StateCell label="Loading">
                <Button variant={variant} loading>
                  Pokračovat
                </Button>
              </StateCell>
            ) : null}
          </div>
        </div>
      ))}
      <div className="flex flex-col gap-3">
        <h4 className="text-sm font-bold text-foreground">Velikosti a ikony</h4>
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm">Malé</Button>
          <Button>Střední (výchozí, 44 px)</Button>
          <Button size="lg">
            Velké <ArrowRight aria-hidden />
          </Button>
          <Button variant="secondary" size="icon" aria-label="Přidat dokument">
            <Plus aria-hidden />
          </Button>
          <Button variant="ghost" size="icon-sm" aria-label="Hledat">
            <Search aria-hidden />
          </Button>
        </div>
        <div className="max-w-sm">
          <StateLabel>Na celou šířku (mobil)</StateLabel>
          <Button block size="lg" className="mt-2">
            Zjistit přesně – zdarma
          </Button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Inputy                                                              */
/* ------------------------------------------------------------------ */

export function InputDemo() {
  return (
    <StateGrid>
      <StateCell label="Výchozí">
        <Field label="Název firmy" hint="Tak, jak je v obchodním rejstříku.">
          <Input placeholder="např. Strojírna Novák s.r.o." />
        </Field>
      </StateCell>
      <StateCell label="Hover (simulace)">
        <Field label="Název firmy">
          <Input placeholder="např. Strojírna Novák s.r.o." className={simulate.inputHover} />
        </Field>
      </StateCell>
      <StateCell label="Focus (simulace)">
        <Field label="Název firmy">
          <Input defaultValue="Strojírna Novák" className={simulate.inputFocus} />
        </Field>
      </StateCell>
      <StateCell label="Vyplněno, nepovinné">
        <Field label="Telefon" optional hint="Poradce vám zavolá jen po předání případu.">
          <Input type="tel" defaultValue="+420 777 123 456" autoComplete="tel" />
        </Field>
      </StateCell>
      <StateCell label="Chyba">
        <Field label="E-mail" error="E-mail nevypadá úplně – chybí v něm zavináč.">
          <Input type="email" defaultValue="petr.novak.cz" />
        </Field>
      </StateCell>
      <StateCell label="Disabled">
        <Field label="Sídlo (z ARES)" hint="Údaje z registru upravíte v dalším kroku.">
          <Input defaultValue="Masarykova 12, 602 00 Brno" disabled />
        </Field>
      </StateCell>
    </StateGrid>
  );
}

export function IcoDemo() {
  const [ico, setIco] = React.useState("");
  const [touched, setTouched] = React.useState(false);
  const validation = validateIco(ico);
  const error = touched && !validation.ok ? validation.message : undefined;
  const [filled, setFilled] = React.useState("27082440");
  const [wrong, setWrong] = React.useState("27082441");

  return (
    <StateGrid>
      <StateCell label="Interaktivní (zkuste vložit „CZ 270 82 440“)">
        <Field
          label="IČO"
          hint="8 číslic, najdete ho na faktuře nebo ve výpisu z ARES."
          error={error}
        >
          <IcoInput value={ico} onValueChange={setIco} onBlur={() => setTouched(true)} />
        </Field>
      </StateCell>
      <StateCell label="Platné IČO">
        <Field label="IČO">
          <IcoInput value={filled} onValueChange={setFilled} />
        </Field>
      </StateCell>
      <StateCell label="Chyba kontrolního součtu">
        <Field
          label="IČO"
          error={
            validateIco(wrong).ok ? undefined : (validateIco(wrong) as { message: string }).message
          }
        >
          <IcoInput value={wrong} onValueChange={setWrong} />
        </Field>
      </StateCell>
    </StateGrid>
  );
}

export function MoneyDemo() {
  const [amount, setAmount] = React.useState<number | null>(1_250_000);
  const [empty, setEmpty] = React.useState<number | null>(null);
  return (
    <StateGrid>
      <StateCell label="Interaktivní">
        <Field
          label="Kolik potřebujete?"
          hint="Stačí odhad, později ho můžete změnit."
          labelAddon={
            <InfoTooltip term="Výše úvěru">
              Částka, kterou si chcete půjčit. Bez úroků a poplatků.
            </InfoTooltip>
          }
        >
          <MoneyInput value={amount} onValueChange={setAmount} />
        </Field>
        <p className="text-sm text-muted-foreground">
          Hodnota pro formulář:{" "}
          <code className="font-mono text-foreground nums">{String(amount)}</code>
        </p>
      </StateCell>
      <StateCell label="Prázdné">
        <Field label="Roční obrat">
          <MoneyInput value={empty} onValueChange={setEmpty} />
        </Field>
      </StateCell>
      <StateCell label="Chyba">
        <Field label="Roční zisk" error="Zisk nemůže být vyšší než obrat (1 600 000 Kč).">
          <MoneyInput value={2_400_000} onValueChange={() => {}} />
        </Field>
      </StateCell>
    </StateGrid>
  );
}

/* ------------------------------------------------------------------ */
/* Select a checkbox                                                   */
/* ------------------------------------------------------------------ */

function PurposeSelect(props: { disabled?: boolean; className?: string; defaultValue?: string }) {
  return (
    <Select defaultValue={props.defaultValue} disabled={props.disabled}>
      <SelectTrigger className={props.className}>
        <SelectValue placeholder="Vyberte účel úvěru" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="provoz">Provoz firmy (zásoby, mzdy, zakázky)</SelectItem>
        <SelectItem value="stroje">Stroje a technologie</SelectItem>
        <SelectItem value="vozidla">Firemní vozidla</SelectItem>
        <SelectItem value="nemovitost">Nemovitost pro podnikání</SelectItem>
        <SelectItem value="refinancovani">Refinancování jiného úvěru</SelectItem>
        <SelectItem value="jine">Jiný účel</SelectItem>
      </SelectContent>
    </Select>
  );
}

export function SelectDemo() {
  return (
    <StateGrid>
      <StateCell label="Výchozí (placeholder)">
        <Field label="Na co peníze potřebujete?">
          <PurposeSelect />
        </Field>
      </StateCell>
      <StateCell label="Vybráno">
        <Field label="Na co peníze potřebujete?">
          <PurposeSelect defaultValue="stroje" />
        </Field>
      </StateCell>
      <StateCell label="Focus (simulace)">
        <Field label="Na co peníze potřebujete?">
          <PurposeSelect className={simulate.inputFocus} />
        </Field>
      </StateCell>
      <StateCell label="Chyba">
        <Field
          label="Na co peníze potřebujete?"
          error="Vyberte prosím účel – podle něj doporučíme typ úvěru."
        >
          <PurposeSelect />
        </Field>
      </StateCell>
      <StateCell label="Disabled">
        <Field label="Na co peníze potřebujete?">
          <PurposeSelect disabled defaultValue="provoz" />
        </Field>
      </StateCell>
    </StateGrid>
  );
}

export function CheckboxDemo() {
  const [checked, setChecked] = React.useState(true);
  return (
    <StateGrid>
      <StateCell label="Nezaškrtnuto">
        <CheckboxField
          label="Souhlasím se zpracováním osobních údajů"
          description="Verze 1 ze dne 30. 11. 2026. [DOPLNIT text]"
        />
      </StateCell>
      <StateCell label="Zaškrtnuto (interaktivní)">
        <CheckboxField
          label="Chci dostávat tipy, jak zlepšit šanci na úvěr"
          checked={checked}
          onCheckedChange={(value) => setChecked(value === true)}
        />
      </StateCell>
      <StateCell label="Částečně (indeterminate)">
        <div className="flex items-center gap-3">
          <Checkbox checked="indeterminate" aria-label="Vybrat všechny případy" />
          <span className="text-sm text-neutral-700">Vybráno 3 z 8</span>
        </div>
      </StateCell>
      <StateCell label="Focus (simulace)">
        <CheckboxField
          label="Nemám daňové přiznání (paušální daň)"
          className="[&_button]:outline [&_button]:outline-2 [&_button]:outline-offset-2 [&_button]:outline-ring"
        />
      </StateCell>
      <StateCell label="Chyba">
        <CheckboxField
          label="Potvrzuji, že jsem oprávněn/a jednat za firmu"
          error="Bez tohoto potvrzení nemůžeme pokračovat."
        />
      </StateCell>
      <StateCell label="Disabled">
        <CheckboxField label="Souhlas s podmínkami (už udělen)" checked disabled />
      </StateCell>
    </StateGrid>
  );
}

/* ------------------------------------------------------------------ */
/* Nahrávání                                                           */
/* ------------------------------------------------------------------ */

const sampleUploads: UploadItemProps[] = [
  {
    name: "danove-priznani-2025.pdf",
    sizeBytes: 1_840_000,
    mimeType: "application/pdf",
    status: "uploading",
    progress: 42,
  },
  {
    name: "vypis-rijen-2026.pdf",
    sizeBytes: 380_000,
    mimeType: "application/pdf",
    status: "processing",
  },
  { name: "rozvaha-2025.pdf", sizeBytes: 920_000, mimeType: "application/pdf", status: "done" },
  {
    name: "foto-potvrzeni-FU.jpg",
    sizeBytes: 3_100_000,
    mimeType: "image/jpeg",
    status: "error",
    errorMessage: "Fotka je rozmazaná. Zkuste ji vyfotit znovu při lepším světle.",
  },
];

export function FileDropzoneDemo() {
  const [items, setItems] = React.useState<UploadItemProps[]>([]);
  return (
    <div className="flex flex-col gap-8">
      <StateGrid className="lg:grid-cols-2">
        <StateCell label="Výchozí (interaktivní – soubory se nikam neodesílají)">
          <FileDropzone
            title="Daňové přiznání za rok 2025"
            onFilesAccepted={(files) => {
              setItems((prev) => [
                ...prev,
                ...files.map((file) => ({
                  name: file.name,
                  sizeBytes: file.size,
                  mimeType: file.type,
                  status: "done" as const,
                })),
              ]);
              toast.success(
                `Nahráno: ${files.length} ${files.length === 1 ? "soubor" : files.length < 5 ? "soubory" : "souborů"}`,
              );
            }}
          />
          {items.length > 0 ? (
            <ul className="flex flex-col gap-2">
              {items.map((item, index) => (
                <UploadItem
                  key={item.name + index}
                  {...item}
                  onRemove={() => setItems((prev) => prev.filter((_, i) => i !== index))}
                />
              ))}
            </ul>
          ) : null}
        </StateCell>
        <StateCell label="Chyba">
          <FileDropzone
            title="Výpisy z účtu za 6 měsíců"
            error="Chybí výpisy za srpen a září 2026."
            onFilesAccepted={() => {}}
          />
        </StateCell>
        <StateCell label="Disabled (případ už je předaný poradci)">
          <FileDropzone title="Další dokumenty" disabled onFilesAccepted={() => {}} />
        </StateCell>
      </StateGrid>
      <div className="flex flex-col gap-2">
        <StateLabel>Stavy nahraného souboru</StateLabel>
        <ul className="flex max-w-xl flex-col gap-2">
          {sampleUploads.map((item) => (
            <UploadItem key={item.name} {...item} onRetry={() => {}} onRemove={() => {}} />
          ))}
        </ul>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Toast, Dialog, Sheet                                                */
/* ------------------------------------------------------------------ */

export function ToastDemo() {
  return (
    <div className="flex flex-wrap gap-3">
      <Button
        variant="secondary"
        onClick={() => toast.success("Uloženo", { description: "Údaje o firmě jsou aktuální." })}
      >
        Úspěch
      </Button>
      <Button
        variant="secondary"
        onClick={() => toast.info("Dokument čteme", { description: "Obvykle to trvá do minuty." })}
      >
        Info
      </Button>
      <Button
        variant="secondary"
        onClick={() =>
          toast.warning("Hodnota se liší od přiznání", {
            description: "Zkontrolujte prosím tržby za rok 2025.",
          })
        }
      >
        Varování
      </Button>
      <Button
        variant="secondary"
        onClick={() =>
          toast.error("Nepodařilo se uložit", {
            description: "Zkontrolujte připojení k internetu.",
            action: { label: "Zkusit znovu", onClick: () => {} },
          })
        }
      >
        Chyba s akcí
      </Button>
    </div>
  );
}

export function DialogDemo() {
  return (
    <div className="flex flex-wrap gap-3">
      <Dialog>
        <DialogTrigger asChild>
          <Button>Předat poradci</Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Předat případ poradci?</DialogTitle>
            <DialogDescription>
              Poradce uvidí údaje o firmě, nahrané dokumenty a výsledek. Ozve se vám do 2 pracovních
              dnů. [DOPLNIT SLA]
            </DialogDescription>
          </DialogHeader>
          <CheckboxField
            label="Souhlasím se sdílením údajů s poradcem"
            description="Verze 1 ze dne 30. 11. 2026."
          />
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="secondary">Ještě ne</Button>
            </DialogClose>
            <Button>Předat poradci</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog>
        <DialogTrigger asChild>
          <Button variant="secondary">Smazat dokument</Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Smazat výpis za říjen?</DialogTitle>
            <DialogDescription>
              Hodnoty, které jsme z něj přečetli, se také odstraní. Tuhle akci nejde vrátit.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="secondary">Nechat</Button>
            </DialogClose>
            <Button variant="destructive">Smazat dokument</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function SheetDemo() {
  return (
    <div className="flex flex-wrap gap-3">
      <Sheet>
        <SheetTrigger asChild>
          <Button variant="secondary">Sheet zespodu (mobil)</Button>
        </SheetTrigger>
        <SheetContent side="bottom">
          <SheetHeader>
            <SheetTitle>Upravit tržby za rok 2025</SheetTitle>
            <SheetDescription>Původní hodnota zůstane v historii.</SheetDescription>
          </SheetHeader>
          <Field label="Tržby 2025">
            <MoneyInput value={14_820_000} onValueChange={() => {}} />
          </Field>
          <SheetFooter>
            <Button block size="lg">
              Uložit opravu
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
      <Sheet>
        <SheetTrigger asChild>
          <Button variant="secondary">Boční panel (poradce)</Button>
        </SheetTrigger>
        <SheetContent side="right">
          <SheetHeader>
            <SheetTitle>Daňové přiznání 2025</SheetTitle>
            <SheetDescription>Nahráno 28. 11. 2026, 4 strany</SheetDescription>
          </SheetHeader>
          <EmptyState
            size="sm"
            icon={FileStack}
            title="Náhled dokumentu"
            description="Tady bude náhled přes krátkodobou podepsanou URL."
          />
        </SheetContent>
      </Sheet>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* DataTable                                                           */
/* ------------------------------------------------------------------ */

type CaseRow = {
  id: string;
  company: string;
  ico: string;
  amount: number;
  score: number;
  status: CaseStatus;
  handedOver: string;
};

const caseRows: CaseRow[] = [
  {
    id: "1",
    company: "Strojírna Novák s.r.o.",
    ico: "27082440",
    amount: 3_000_000,
    score: 78,
    status: "v_kontrole",
    handedOver: "2026-11-27",
  },
  {
    id: "2",
    company: "Tomáš Dvořák – instalatérství",
    ico: "00006947",
    amount: 400_000,
    score: 54,
    status: "doplneni",
    handedOver: "2026-11-25",
  },
  {
    id: "3",
    company: "Pekárna U Mlýna s.r.o.",
    ico: "25596641",
    amount: 1_250_000,
    score: 66,
    status: "predano",
    handedOver: "2026-11-29",
  },
  {
    id: "4",
    company: "Elektro Svoboda",
    ico: "12345679",
    amount: 650_000,
    score: 31,
    status: "k_posouzeni",
    handedOver: "2026-11-30",
  },
  {
    id: "5",
    company: "Kovo Horák a.s.",
    ico: "45274649",
    amount: 5_500_000,
    score: 84,
    status: "podano",
    handedOver: "2026-11-18",
  },
];

const col = createDataTableColumns<CaseRow>();
const caseColumns = col.columns([
  col.accessor("company", {
    header: "Firma",
    cell: (info) => (
      <div className="flex flex-col">
        <span className="font-semibold">{info.getValue()}</span>
        <span className="text-xs text-muted-foreground nums">IČO {info.row.original.ico}</span>
      </div>
    ),
  }),
  col.accessor("amount", {
    header: "Požadavek",
    meta: { numeric: true },
    cell: (info) => <MoneyValue value={info.getValue()} size="sm" />,
  }),
  col.accessor("score", {
    header: "Skóre",
    meta: { numeric: true },
    cell: (info) => <span className="font-semibold">{info.getValue()}</span>,
  }),
  col.accessor("status", {
    header: "Stav",
    enableSorting: false,
    cell: (info) => <CaseStatusBadge status={info.getValue()} />,
  }),
  col.accessor("handedOver", {
    header: "Předáno",
    meta: { numeric: true, hideBelow: "lg" },
    cell: (info) => formatDate(info.getValue()),
  }),
]);

function CaseCard({ row }: { row: CaseRow }) {
  return (
    <a
      href="#"
      className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-4 shadow-xs hover:border-border-strong"
    >
      <div className="flex items-start justify-between gap-3">
        <span className="font-semibold text-foreground">{row.company}</span>
        <span className="text-sm font-semibold text-foreground nums">{row.score}/100</span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <CaseStatusBadge status={row.status} />
        <MoneyValue value={row.amount} size="sm" />
      </div>
    </a>
  );
}

export function DataTableDemo() {
  const [mode, setMode] = React.useState<"data" | "loading" | "empty">("data");
  return (
    <div className="flex flex-col gap-4">
      <div role="group" aria-label="Stav ukázky tabulky" className="flex flex-wrap gap-2">
        {(["data", "loading", "empty"] as const).map((m) => (
          <Button
            key={m}
            size="sm"
            variant={mode === m ? "soft" : "ghost"}
            aria-pressed={mode === m}
            onClick={() => setMode(m)}
          >
            {m === "data" ? "S daty" : m === "loading" ? "Načítání" : "Prázdná"}
          </Button>
        ))}
      </div>
      <DataTable
        caption="Případy přiřazené poradci"
        columns={caseColumns}
        data={mode === "data" ? caseRows : []}
        loading={mode === "loading"}
        initialSorting={[{ id: "score", desc: true }]}
        getRowId={(row) => row.id}
        renderMobileCard={(row) => <CaseCard row={row} />}
        empty={
          <EmptyState
            icon={Inbox}
            title="Zatím tu nejsou žádné případy"
            description="Jakmile vám firma předá případ, objeví se tady a pošleme vám e-mail."
          />
        }
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Alerty a prázdné stavy (statické, ale s akcemi)                      */
/* ------------------------------------------------------------------ */

export function AlertDemo() {
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <Alert tone="info" title="Skóre ani odhad nejsou příslib úvěru">
        Jde o orientační výpočet z vašich dokladů. O úvěru vždy rozhoduje banka, s žádostí vám
        pomůže poradce.
      </Alert>
      <Alert tone="success" title="Podklady jsou kompletní">
        Můžete si stáhnout balíček pro banku nebo případ rovnou předat poradci.
      </Alert>
      <Alert
        tone="warning"
        title="Účel může být spotřebitelský"
        action={
          <Button size="sm" variant="secondary">
            Upravit účel
          </Button>
        }
      >
        Pomáháme jen s podnikatelskými úvěry. Případ předáme poradci, který ho posoudí.
      </Alert>
      <Alert
        tone="error"
        title="Registr ARES teď neodpovídá"
        action={
          <>
            <Button size="sm">Zkusit znovu</Button>
            <Button size="sm" variant="ghost">
              Vyplnit ručně
            </Button>
          </>
        }
      >
        Nevadí – údaje můžete vyplnit ručně a pokračovat. Později je ověříme.
      </Alert>
    </div>
  );
}

export function EmptyStateDemo() {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <EmptyState
        icon={FolderOpen}
        title="Zatím jste nenahráli žádný dokument"
        description="Začněte daňovým přiznáním – z něj zjistíme nejvíc."
        action={<Button>Nahrát dokument</Button>}
      />
      <EmptyState
        size="sm"
        icon={Search}
        title="Nic jsme nenašli"
        description="Zkuste hledat podle IČO nebo části názvu firmy."
        action={
          <Button variant="secondary" size="sm">
            Zrušit filtry
          </Button>
        }
      />
    </div>
  );
}

export function ProgressRingDemo() {
  const [value, setValue] = React.useState(72);
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-8">
        <StateCell label="Nízké (< 40)">
          <ProgressRing value={28} size={136} />
        </StateCell>
        <StateCell label="Střední (40–69)">
          <ProgressRing value={55} size={136} />
        </StateCell>
        <StateCell label="Vysoké (≥ 70)">
          <ProgressRing value={84} size={136} />
        </StateCell>
        <StateCell label="Interaktivní">
          <ProgressRing value={value} />
        </StateCell>
      </div>
      <div className="flex flex-wrap gap-2">
        {[18, 47, 72, 95].map((v) => (
          <Button
            key={v}
            size="sm"
            variant={v === value ? "soft" : "ghost"}
            aria-pressed={v === value}
            onClick={() => setValue(v)}
          >
            Skóre {v}
          </Button>
        ))}
      </div>
    </div>
  );
}
