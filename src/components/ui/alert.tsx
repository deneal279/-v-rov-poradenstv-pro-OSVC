import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";

const alertVariants = cva(
  "relative flex gap-3 rounded-lg border p-4 text-sm leading-6 [&>svg]:mt-0.5 [&>svg]:size-5 [&>svg]:shrink-0",
  {
    variants: {
      tone: {
        info: "border-info-200 bg-info-50 text-neutral-800 [&>svg]:text-info-700",
        success: "border-success-200 bg-success-50 text-neutral-800 [&>svg]:text-success-700",
        warning: "border-warning-200 bg-warning-50 text-neutral-800 [&>svg]:text-warning-700",
        error: "border-error-200 bg-error-50 text-neutral-800 [&>svg]:text-error-700",
        neutral: "border-border bg-surface-muted text-neutral-800 [&>svg]:text-neutral-600",
      },
    },
    defaultVariants: { tone: "info" },
  },
);

const icons = {
  info: Info,
  success: CircleCheck,
  warning: TriangleAlert,
  error: CircleAlert,
  neutral: Info,
} as const;

export interface AlertProps
  extends Omit<React.ComponentProps<"div">, "title">, VariantProps<typeof alertVariants> {
  title?: React.ReactNode;
  /** Tlačítko nebo odkaz pod textem. */
  action?: React.ReactNode;
  /**
   * Ohlásit čtečce hned po zobrazení: „assertive“ jen pro chyby po akci uživatele,
   * „polite“ pro výsledky akcí. Statické informace nechte bez ohlášení.
   */
  announce?: "polite" | "assertive";
}

export function Alert({
  className,
  tone = "info",
  title,
  action,
  announce,
  children,
  ...props
}: AlertProps) {
  const Icon = icons[tone ?? "info"];
  return (
    <div
      data-slot="alert"
      role={announce === "assertive" ? "alert" : announce === "polite" ? "status" : undefined}
      className={cn(alertVariants({ tone }), className)}
      {...props}
    >
      <Icon aria-hidden />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {title ? <p className="font-bold text-foreground">{title}</p> : null}
        {children ? <div className="text-neutral-700">{children}</div> : null}
        {action ? <div className="mt-2 flex flex-wrap gap-2">{action}</div> : null}
      </div>
    </div>
  );
}
