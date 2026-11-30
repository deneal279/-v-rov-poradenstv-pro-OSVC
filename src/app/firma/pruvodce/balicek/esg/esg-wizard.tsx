"use client";

import * as React from "react";
import Link from "next/link";
import { Download, Info } from "lucide-react";
import {
  ESG_QUESTIONS,
  ESG_SECTIONS,
  answerLabel,
  esgProgress,
  type EsgAnswers,
  type EsgQuestion,
} from "@/lib/esg/questions";
import { cn } from "@/lib/utils";
import { Alert } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ProgressBar } from "@/components/ui/progress-bar";
import { saveEsgAction } from "../actions";

type Prefilled = Record<string, { value: string; source: string }>;
const STEPS = [...ESG_SECTIONS.map((s) => s.id), "souhrn"] as const;

function Question({
  q,
  value,
  onChange,
  prefill,
  error,
}: {
  q: EsgQuestion;
  value: string;
  onChange: (v: string) => void;
  prefill?: { value: string; source: string };
  error?: string;
}) {
  const helpId = `${q.id}-napoveda`;
  const errorId = `${q.id}-chyba`;
  const describedBy = [helpId, error ? errorId : null].filter(Boolean).join(" ");
  const prefillNote =
    prefill && prefill.value === value ? (
      <p className="flex items-start gap-1 text-xs font-medium text-primary">
        <Info aria-hidden className="mt-0.5 size-3.5 shrink-0" />
        Předvyplněno: {prefill.source}
      </p>
    ) : null;
  if (q.options)
    return (
      <fieldset className="flex flex-col gap-2" aria-describedby={describedBy} data-question={q.id}>
        <legend className="mb-1 font-semibold text-foreground">{q.text}</legend>
        <p id={helpId} className="text-sm text-muted-foreground">
          {q.help}
        </p>
        {prefillNote}
        <div className="flex flex-wrap gap-2">
          {q.options.map((o) => (
            <label
              key={o.value}
              className={cn(
                "flex min-h-11 cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/40",
                value === o.value
                  ? "border-primary bg-primary-soft font-semibold text-primary-soft-foreground"
                  : "border-border-strong bg-surface text-foreground",
              )}
            >
              <input
                type="radio"
                name={q.id}
                value={o.value}
                checked={value === o.value}
                onChange={() => onChange(o.value)}
                className="size-4 accent-[var(--color-primary)]"
              />
              {o.label}
            </label>
          ))}
        </div>
        {error ? (
          <p id={errorId} className="text-sm font-medium text-error-700">
            {error}
          </p>
        ) : null}
      </fieldset>
    );
  const id = `esg-${q.id}`;
  return (
    <div className="flex flex-col gap-2" data-question={q.id}>
      <label htmlFor={id} className="font-semibold text-foreground">
        {q.text}
        {q.optional ? (
          <span className="font-normal text-muted-foreground"> (nepovinné)</span>
        ) : null}
      </label>
      <p id={helpId} className="text-sm text-muted-foreground">
        {q.help}
      </p>
      {prefillNote}
      {q.type === "number" ? (
        <div className="flex max-w-48 items-center gap-2">
          <Input
            id={id}
            inputMode="numeric"
            value={value}
            onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))}
            aria-describedby={describedBy}
            aria-invalid={error ? true : undefined}
          />
          <span className="text-sm text-muted-foreground">{q.unit}</span>
        </div>
      ) : (
        <textarea
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          rows={3}
          maxLength={1000}
          aria-describedby={describedBy}
          className="rounded-md border border-border-strong bg-surface p-3 text-[0.9375rem] text-foreground focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none"
        />
      )}
      {error ? (
        <p id={errorId} className="text-sm font-medium text-error-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function EsgWizard({
  initial,
  prefilled,
  editable,
}: {
  initial: EsgAnswers;
  prefilled: Prefilled;
  editable: boolean;
}) {
  const [answers, setAnswers] = React.useState<EsgAnswers>(initial);
  const [step, setStep] = React.useState(0);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [pending, startTransition] = React.useTransition();
  const headingRef = React.useRef<HTMLHeadingElement>(null);
  const progress = esgProgress(answers);
  const current = STEPS[step];
  const section = ESG_SECTIONS.find((s) => s.id === current);
  const questions = ESG_QUESTIONS.filter((q) => q.section === current);

  function go(next: number) {
    setStep(next);
    setErrors({});
    requestAnimationFrame(() => headingRef.current?.focus());
  }

  function saveAndContinue() {
    const missing = Object.fromEntries(
      questions
        .filter((q) => !q.optional && !(answers[q.id] ?? "").trim())
        .map((q) => [q.id, "Vyberte nebo vyplňte odpověď (můžete zvolit „Nevím“)."]),
    );
    if (Object.keys(missing).length) return setErrors(missing);
    startTransition(async () => {
      const result = await saveEsgAction(
        Object.fromEntries(questions.map((q) => [q.id, answers[q.id] ?? ""])),
      );
      if (!result.ok) return setErrors(result.errors);
      go(step + 1);
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <p className="text-sm font-semibold text-primary">
          Část {step + 1} z {STEPS.length} · {section?.title ?? "Souhrn"}
        </p>
        <ProgressBar
          value={(progress.answered / progress.total) * 100}
          label="Zodpovězené otázky"
        />
        <p className="text-xs text-muted-foreground nums">
          Zodpovězeno {progress.answered} z {progress.total}
        </p>
      </div>
      <h2
        ref={headingRef}
        tabIndex={-1}
        className="text-xl font-bold tracking-heading text-foreground focus:outline-none"
      >
        {section?.title ?? "Souhrn a export"}
      </h2>
      {section ? (
        <>
          <p className="-mt-3 text-muted-foreground">{section.intro}</p>
          <Card className="flex flex-col gap-6 p-5">
            {questions.map((q) => (
              <Question
                key={q.id}
                q={q}
                value={answers[q.id] ?? ""}
                prefill={prefilled[q.id]}
                error={errors[q.id]}
                onChange={(v) => setAnswers((a) => ({ ...a, [q.id]: v }))}
              />
            ))}
          </Card>
          {errors._ ? <Alert tone="error">{errors._}</Alert> : null}
          <div className="flex flex-col gap-2 sm:flex-row">
            {editable ? (
              <Button size="lg" onClick={saveAndContinue} disabled={pending} className="sm:flex-1">
                Uložit a pokračovat
              </Button>
            ) : (
              <Button size="lg" onClick={() => go(step + 1)} className="sm:flex-1">
                Další
              </Button>
            )}
            {step > 0 ? (
              <Button size="lg" variant="secondary" onClick={() => go(step - 1)}>
                Zpět
              </Button>
            ) : null}
          </div>
        </>
      ) : (
        <>
          {progress.complete ? (
            <Alert tone="success" title="Dotazník je vyplněný">
              Odpovědi přidáme do balíčku. Stáhnout si je můžete i zvlášť.
            </Alert>
          ) : (
            <Alert tone="info">
              Některé otázky zatím nejsou zodpovězené. Můžete se k nim vrátit.
            </Alert>
          )}
          {ESG_SECTIONS.map((s) => (
            <Card key={s.id} className="flex flex-col gap-2 p-5">
              <h3 className="font-bold text-foreground">{s.title}</h3>
              <dl className="flex flex-col divide-y divide-border">
                {ESG_QUESTIONS.filter((q) => q.section === s.id).map((q) => (
                  <div
                    key={q.id}
                    className="flex flex-col gap-0.5 py-2 sm:flex-row sm:justify-between sm:gap-4"
                  >
                    <dt className="text-sm text-neutral-700">{q.text}</dt>
                    <dd className="shrink-0 text-sm font-semibold text-foreground">
                      {answerLabel(q, answers[q.id])}
                    </dd>
                  </div>
                ))}
              </dl>
            </Card>
          ))}
          <div className="flex flex-wrap gap-2">
            <a
              href="/api/esg/export?format=pdf"
              className={buttonVariants({ variant: "secondary" })}
            >
              <Download aria-hidden />
              Stáhnout PDF
            </a>
            <a
              href="/api/esg/export?format=csv"
              className={buttonVariants({ variant: "secondary" })}
            >
              <Download aria-hidden />
              Stáhnout pro Excel (CSV)
            </a>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Link
              href="/firma/pruvodce/balicek"
              className={cn(buttonVariants({ size: "lg" }), "sm:flex-1")}
            >
              Zpět k balíčku
            </Link>
            <Button size="lg" variant="secondary" onClick={() => go(0)}>
              Upravit odpovědi
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
