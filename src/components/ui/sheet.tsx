"use client";

import * as React from "react";
import { Dialog as SheetPrimitive } from "radix-ui";
import { cva, type VariantProps } from "class-variance-authority";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { DialogOverlay } from "./dialog";

export const Sheet = SheetPrimitive.Root;
export const SheetTrigger = SheetPrimitive.Trigger;
export const SheetClose = SheetPrimitive.Close;
export const SheetTitle = ({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Title>) => (
  <SheetPrimitive.Title
    className={cn("text-lg font-bold tracking-heading text-foreground", className)}
    {...props}
  />
);
export const SheetDescription = ({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Description>) => (
  <SheetPrimitive.Description
    className={cn("text-sm text-muted-foreground", className)}
    {...props}
  />
);

const sheetVariants = cva("fixed z-50 flex flex-col gap-4 bg-surface shadow-lg", {
  variants: {
    side: {
      /** Mobil: panel zespodu, dosažitelný palcem. */
      bottom:
        "inset-x-0 bottom-0 max-h-[85dvh] rounded-t-xl px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] data-[state=closed]:animate-slide-down data-[state=open]:animate-slide-up",
      /** Desktop: boční panel (např. detail dokumentu u poradce). */
      right:
        "inset-y-0 right-0 h-full w-[min(28rem,100vw)] border-l border-border p-6 data-[state=closed]:animate-slide-out-right data-[state=open]:animate-slide-in-right",
    },
  },
  defaultVariants: { side: "bottom" },
});

export function SheetContent({
  side = "bottom",
  className,
  children,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Content> & VariantProps<typeof sheetVariants>) {
  return (
    <SheetPrimitive.Portal>
      <DialogOverlay />
      <SheetPrimitive.Content className={cn(sheetVariants({ side }), className)} {...props}>
        {side === "bottom" ? (
          <span aria-hidden className="mx-auto h-1.5 w-10 shrink-0 rounded-full bg-neutral-300" />
        ) : null}
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto">{children}</div>
        <SheetPrimitive.Close
          className="absolute top-3 right-3 grid size-10 place-items-center rounded-full text-muted-foreground hover:bg-neutral-100 hover:text-foreground"
          aria-label="Zavřít"
        >
          <X aria-hidden className="size-5" />
        </SheetPrimitive.Close>
      </SheetPrimitive.Content>
    </SheetPrimitive.Portal>
  );
}

export function SheetHeader({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("flex flex-col gap-1 pr-10", className)} {...props} />;
}

export function SheetFooter({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("mt-auto flex flex-col gap-2 pt-2", className)} {...props} />;
}
