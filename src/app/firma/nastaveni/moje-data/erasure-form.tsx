"use client";

import { useActionState } from "react";
import { Trash2 } from "lucide-react";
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
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { requestErasureAction, type ErasureState } from "../../actions";

export function ErasureForm({ pending: alreadyPending }: { pending: boolean }) {
  const [state, action, pending] = useActionState<ErasureState, FormData>(requestErasureAction, {});
  if (alreadyPending || state.done) {
    return (
      <Alert
        tone="info"
        title="Žádost o výmaz jsme přijali"
        announce={state.done ? "polite" : undefined}
      >
        Vyřídíme ji do 30 dnů a dáme vám vědět e-mailem. Údaje, které musíme ze zákona uchovat,
        smažeme až po uplynutí lhůty. [DOPLNIT právníkem – lhůty]
      </Alert>
    );
  }
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="secondary">
          <Trash2 aria-hidden /> Požádat o výmaz údajů
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Opravdu smazat váš účet a údaje?</DialogTitle>
          <DialogDescription>
            Smažeme účet, údaje o firmě i nahrané dokumenty. Případ rozpracovaný s poradcem se tím
            ukončí. Tuhle akci nejde vrátit.
          </DialogDescription>
        </DialogHeader>
        <form action={action} className="flex flex-col gap-4">
          <Field label="Chcete nám něco vzkázat?" optional>
            <textarea
              name="note"
              rows={3}
              maxLength={2000}
              className="w-full rounded-md border border-input bg-surface px-3.5 py-2.5 text-base shadow-xs focus-visible:border-ring focus-visible:shadow-(--shadow-focus) focus-visible:outline-none"
            />
          </Field>
          <label className="flex cursor-pointer items-start gap-3 text-[0.9375rem] leading-6 text-foreground">
            <input
              type="checkbox"
              name="confirm"
              className="mt-0.5 size-5 shrink-0 accent-[var(--color-primary)]"
            />
            Rozumím, že výmaz nejde vrátit.
          </label>
          {state.error ? (
            <Alert tone="error" announce="assertive">
              {state.error}
            </Alert>
          ) : null}
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="secondary">
                Zpět
              </Button>
            </DialogClose>
            <Button type="submit" variant="destructive" loading={pending}>
              Odeslat žádost o výmaz
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
