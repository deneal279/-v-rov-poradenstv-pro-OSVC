import { CircleAlert } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

export function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="flex items-start gap-2 rounded-md border border-error-200 bg-error-50 p-3 text-sm font-medium text-error-700"
    >
      <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
      {message}
    </p>
  );
}

export function AuthCardSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-6"
    >
      <span className="sr-only">Načítáme…</span>
      <Skeleton className="h-11 w-full" />
      <Skeleton className="h-11 w-full" />
      <Skeleton className="h-20 w-full" />
      <Skeleton className="h-12 w-full" />
    </div>
  );
}

export function AuthHeading({ title, text }: { title: string; text?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-2">
      <h1 className="text-3xl font-extrabold tracking-display text-foreground">{title}</h1>
      {text ? <p className="text-[1.0625rem] leading-7 text-neutral-700">{text}</p> : null}
    </div>
  );
}
