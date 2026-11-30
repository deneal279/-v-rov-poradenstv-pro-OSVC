"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, Check, ShieldAlert } from "lucide-react";
import { ADVISOR_TRANSITIONS } from "@/lib/advisor/board";
import { formatDate, formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { ShortcutsHelp, useHotkeys } from "@/components/app/advisor-tools";
import {
  addNoteAction,
  addTaskAction,
  consumerDecisionAction,
  saveDealAction,
  toggleTaskAction,
  transitionAction,
  type Result,
} from "./actions";

function notify(r: Result) {
  if (r.ok) toast.success(r.message ?? "Uloženo");
  else toast.error(r.error);
}

const fieldClass =
  "w-full rounded-md border border-border-strong bg-surface p-2.5 text-sm text-foreground placeholder:text-neutral-500 focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none";

/** Rychlé akce: přechody stavu povolené poradci (důvod v dialogu, když je povinný). */
export function QuickActions({ caseId, status }: { caseId: string; status: string }) {
  const actions = ADVISOR_TRANSITIONS[status] ?? [];
  const [target, setTarget] = React.useState<(typeof actions)[number] | null>(null);
  const [reason, setReason] = React.useState("");
  const [pending, start] = React.useTransition();
  const router = useRouter();
  useHotkeys({ b: () => router.push("/poradce") });
  const go = (to: string, why: string) =>
    start(async () => {
      const r = await transitionAction(caseId, to, why);
      notify(r);
      if (r.ok) {
        setTarget(null);
        setReason("");
      }
    });
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Rychlé akce">
      {actions.map((a, i) => (
        <Button
          key={a.to}
          size="sm"
          variant={a.tone === "danger" ? "secondary" : i === 0 ? "primary" : "secondary"}
          disabled={pending}
          onClick={() => (a.reasonRequired ? setTarget(a) : go(a.to, ""))}
        >
          {a.label}
        </Button>
      ))}
      <ShortcutsHelp
        shortcuts={[
          ["n", "Nová poznámka"],
          ["u", "Nový úkol"],
          ["b", "Zpět na přehled"],
          ["d", "Tmavý / světlý režim (v přehledu)"],
          ["?", "Tato nápověda"],
        ]}
      />
      <Dialog open={target !== null} onOpenChange={(o) => !o && setTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{target?.label}</DialogTitle>
            <DialogDescription>
              Napište důvod. U doplnění ho uvidí klient v e-mailu a na stránce stavu.
            </DialogDescription>
          </DialogHeader>
          <label htmlFor="duvod" className="text-sm font-medium text-foreground">
            Důvod
          </label>
          <textarea
            id="duvod"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={4}
            className={fieldClass}
          />
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="secondary">Zrušit</Button>
            </DialogClose>
            <Button
              disabled={pending || reason.trim().length < 3}
              onClick={() => target && go(target.to, reason)}
            >
              Potvrdit
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Povinné rozhodnutí poradce u „Možný spotřebitelský účel“. */
export function ConsumerDecision({ caseId, reason }: { caseId: string; reason: string | null }) {
  const [decision, setDecision] = React.useState("");
  const [why, setWhy] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [pending, start] = React.useTransition();
  return (
    <section
      aria-labelledby="spotrebitel"
      className="flex flex-col gap-3 rounded-lg border-2 border-warning-200 bg-warning-50 p-4"
      data-testid="spotrebitelsky-ucel"
    >
      <h2 id="spotrebitel" className="flex items-center gap-2 font-bold text-foreground">
        <ShieldAlert aria-hidden className="size-5 text-warning-700" />
        Možný spotřebitelský účel – rozhodněte
      </h2>
      <p className="text-sm text-foreground">
        Aplikace u popisu účelu zachytila: <strong>{reason ?? "neuvedeno"}</strong>. Služba je jen
        pro podnikatelské úvěry. Bez vašeho rozhodnutí případ nepokračuje.
      </p>
      <fieldset className="flex flex-col gap-2">
        <legend className="sr-only">Rozhodnutí</legend>
        {[
          ["podnikatelsky", "Podnikatelský účel – klient pokračuje ve sběru podkladů"],
          ["spotrebitelsky", "Spotřebitelský účel – případ uzavřít (mimo rozsah služby)"],
        ].map(([v, l]) => (
          <label key={v} className="flex items-start gap-2 text-sm text-foreground">
            <input
              type="radio"
              name="rozhodnuti"
              value={v}
              checked={decision === v}
              onChange={() => setDecision(v)}
              className="mt-0.5 size-4"
            />
            {l}
          </label>
        ))}
      </fieldset>
      <label htmlFor="zduvodneni" className="text-sm font-medium text-foreground">
        Zdůvodnění (povinné, uloží se do auditu)
      </label>
      <textarea
        id="zduvodneni"
        value={why}
        onChange={(e) => setWhy(e.target.value)}
        rows={3}
        className={fieldClass}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? "zduvodneni-chyba" : undefined}
      />
      {error ? (
        <p id="zduvodneni-chyba" className="text-sm font-medium text-error-700">
          {error}
        </p>
      ) : null}
      <Button
        className="w-fit"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await consumerDecisionAction(caseId, decision, why);
            if (!r.ok) setError(r.error);
            notify(r);
          })
        }
      >
        Uložit rozhodnutí
      </Button>
    </section>
  );
}

export function NotesPanel({
  caseId,
  notes,
}: {
  caseId: string;
  notes: Array<{ id: string; body: string; created_at: string; author: string | null }>;
}) {
  const [body, setBody] = React.useState("");
  const [pending, start] = React.useTransition();
  const ref = React.useRef<HTMLTextAreaElement>(null);
  useHotkeys({ n: () => ref.current?.focus() });
  return (
    <div className="flex flex-col gap-3">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const r = await addNoteAction(caseId, body);
            notify(r);
            if (r.ok) setBody("");
          });
        }}
        className="flex flex-col gap-2"
      >
        <label htmlFor="poznamka" className="text-sm font-medium text-foreground">
          Nová interní poznámka{" "}
          <span className="font-normal text-muted-foreground">(klient ji nevidí)</span>
        </label>
        <textarea
          id="poznamka"
          ref={ref}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={3}
          maxLength={4000}
          className={fieldClass}
          aria-keyshortcuts="n"
        />
        <Button type="submit" size="sm" className="w-fit" disabled={pending || !body.trim()}>
          Přidat poznámku
        </Button>
      </form>
      {notes.length ? (
        <ul className="flex flex-col gap-2">
          {notes.map((n) => (
            <li key={n.id} className="rounded-md bg-surface-muted p-3 text-sm">
              <p className="whitespace-pre-line text-foreground">{n.body}</p>
              <p className="mt-1 text-xs text-muted-foreground nums">
                {n.author ?? "—"} · {formatDateTime(n.created_at)}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">Zatím žádné poznámky.</p>
      )}
    </div>
  );
}

export function TasksPanel({
  caseId,
  tasks,
  today,
}: {
  caseId: string;
  tasks: Array<{ id: string; title: string; due_on: string | null; done_at: string | null }>;
  today: string;
}) {
  const [title, setTitle] = React.useState("");
  const [due, setDue] = React.useState("");
  const [pending, start] = React.useTransition();
  const ref = React.useRef<HTMLInputElement>(null);
  useHotkeys({ u: () => ref.current?.focus() });
  return (
    <div className="flex flex-col gap-3">
      <form
        className="flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const r = await addTaskAction(caseId, title, due);
            notify(r);
            if (r.ok) {
              setTitle("");
              setDue("");
            }
          });
        }}
      >
        <label htmlFor="ukol" className="text-sm font-medium text-foreground">
          Nový úkol
        </label>
        <Input
          id="ukol"
          ref={ref}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={300}
          placeholder="Např. Vyžádat potvrzení o bezdlužnosti"
          aria-keyshortcuts="u"
        />
        <div className="flex flex-wrap items-end gap-2">
          <div className="flex flex-col gap-1">
            <label htmlFor="termin" className="text-xs font-medium text-muted-foreground">
              Termín
            </label>
            <input
              id="termin"
              type="date"
              value={due}
              onChange={(e) => setDue(e.target.value)}
              className="h-9 rounded-md border border-border-strong bg-surface px-2 text-sm text-foreground"
            />
          </div>
          <Button type="submit" size="sm" disabled={pending || title.trim().length < 2}>
            Přidat úkol
          </Button>
        </div>
      </form>
      {tasks.length ? (
        <ul className="flex flex-col divide-y divide-border">
          {tasks.map((t) => {
            const late = !t.done_at && t.due_on !== null && t.due_on < today;
            return (
              <li key={t.id} className="flex items-start gap-3 py-2" data-task={t.title}>
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={!!t.done_at}
                  aria-label={`Hotovo: ${t.title}`}
                  onClick={() =>
                    start(async () => notify(await toggleTaskAction(caseId, t.id, !t.done_at)))
                  }
                  className={cn(
                    "mt-0.5 grid size-5 shrink-0 place-items-center rounded-sm border",
                    t.done_at
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-input bg-surface",
                  )}
                >
                  {t.done_at ? <Check aria-hidden className="size-3.5" /> : null}
                </button>
                <div className="flex flex-col">
                  <span
                    className={cn(
                      "text-sm",
                      t.done_at ? "text-muted-foreground line-through" : "text-foreground",
                    )}
                  >
                    {t.title}
                  </span>
                  {t.due_on ? (
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 text-xs nums",
                        late ? "font-semibold text-error-700" : "text-muted-foreground",
                      )}
                    >
                      <CalendarClock aria-hidden className="size-3.5" />
                      {formatDate(t.due_on)}
                      {late ? " – po termínu" : ""}
                    </span>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">Žádné úkoly.</p>
      )}
    </div>
  );
}

type Deal = {
  provider_id: string | null;
  product: string | null;
  amount: string | null;
  term_months: number | null;
  drawn_on: string | null;
  commission_amount: string | null;
  commission_note: string | null;
} | null;

export function DealForm({
  caseId,
  deal,
  providers,
  products,
}: {
  caseId: string;
  deal: Deal;
  providers: Array<{ id: string; name: string }>;
  products: Array<[string, string]>;
}) {
  const [pending, start] = React.useTransition();
  const [error, setError] = React.useState<string | null>(null);
  const num = (v: FormDataEntryValue | null) => {
    const s = String(v ?? "")
      .replace(/\s/g, "")
      .replace(",", ".");
    return s ? Number(s) : null;
  };
  return (
    <form
      className="grid gap-3 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const input = {
          providerId: String(f.get("providerId") || "") || null,
          product: String(f.get("product") || "") || null,
          amount: num(f.get("amount")),
          termMonths: num(f.get("termMonths")),
          drawnOn: String(f.get("drawnOn") || "") || null,
          commissionAmount: num(f.get("commissionAmount")),
          commissionNote: String(f.get("commissionNote") || "") || null,
        };
        if (
          [input.amount, input.termMonths, input.commissionAmount].some(
            (x) => x !== null && Number.isNaN(x),
          )
        )
          return setError("Částky a splatnost zadejte jako čísla.");
        setError(null);
        start(async () => {
          const r = await saveDealAction(caseId, input);
          if (!r.ok) setError(r.error);
          notify(r);
        });
      }}
    >
      {[
        ["providerId", "Poskytovatel"],
        ["product", "Produkt"],
      ].map(([name, label]) => (
        <div key={name} className="flex flex-col gap-1">
          <label htmlFor={`obchod-${name}`} className="text-sm font-medium text-foreground">
            {label}
          </label>
          <select
            id={`obchod-${name}`}
            name={name}
            defaultValue={(name === "providerId" ? deal?.provider_id : deal?.product) ?? ""}
            className="h-10 rounded-md border border-border-strong bg-surface px-2 text-sm text-foreground"
          >
            <option value="">—</option>
            {(name === "providerId" ? providers.map((p) => [p.id, p.name]) : products).map(
              ([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ),
            )}
          </select>
        </div>
      ))}
      {[
        ["amount", "Částka úvěru (Kč)", deal?.amount, "decimal"],
        ["termMonths", "Splatnost (měsíce)", deal?.term_months, "numeric"],
        ["commissionAmount", "Provize (Kč)", deal?.commission_amount, "decimal"],
      ].map(([name, label, value, mode]) => (
        <div key={String(name)} className="flex flex-col gap-1">
          <label htmlFor={`obchod-${name}`} className="text-sm font-medium text-foreground">
            {label}
          </label>
          <Input
            id={`obchod-${name}`}
            name={String(name)}
            inputMode={mode as "decimal"}
            defaultValue={value === null || value === undefined ? "" : String(Number(value))}
          />
        </div>
      ))}
      <div className="flex flex-col gap-1">
        <label htmlFor="obchod-drawnOn" className="text-sm font-medium text-foreground">
          Datum čerpání
        </label>
        <input
          id="obchod-drawnOn"
          name="drawnOn"
          type="date"
          defaultValue={deal?.drawn_on ?? ""}
          className="h-10 rounded-md border border-border-strong bg-surface px-2 text-sm text-foreground"
        />
      </div>
      <div className="flex flex-col gap-1 sm:col-span-2">
        <label htmlFor="obchod-commissionNote" className="text-sm font-medium text-foreground">
          Poznámka k provizi
        </label>
        <Input
          id="obchod-commissionNote"
          name="commissionNote"
          defaultValue={deal?.commission_note ?? ""}
          maxLength={1000}
        />
        <p className="text-xs text-muted-foreground">
          Zatím jen záznam – pravidla výpočtu provize doplníme.
        </p>
      </div>
      {error ? (
        <Alert tone="error" className="sm:col-span-2">
          {error}
        </Alert>
      ) : null}
      <Button type="submit" size="sm" className="w-fit" disabled={pending}>
        Uložit obchod
      </Button>
    </form>
  );
}
