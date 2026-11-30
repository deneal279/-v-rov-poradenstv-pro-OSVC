"use client";

import { Toaster as Sonner, toast } from "sonner";
import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";

export { toast };

/**
 * Toasty jen pro potvrzení akcí („Uloženo“), ne pro důležité informace –
 * ty patří do Alert na stránce. Sonner je ohlašuje čtečkám přes aria-live.
 */
export function Toaster() {
  return (
    <Sonner
      position="bottom-center"
      offset={16}
      mobileOffset={16}
      duration={5000}
      closeButton
      containerAriaLabel="Oznámení"
      icons={{
        success: <CircleCheck aria-hidden className="size-5 text-success-700" />,
        error: <CircleAlert aria-hidden className="size-5 text-error-700" />,
        warning: <TriangleAlert aria-hidden className="size-5 text-warning-700" />,
        info: <Info aria-hidden className="size-5 text-info-700" />,
      }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            "flex w-full items-start gap-3 rounded-lg border border-border bg-surface p-4 font-sans text-sm text-foreground shadow-lg sm:w-[22rem] data-[visible=false]:[&>[data-close-button]]:hidden",
          title: "font-semibold leading-5",
          description: "mt-0.5 text-muted-foreground",
          actionButton:
            "ml-auto h-8 shrink-0 rounded-md bg-primary px-3 text-sm font-semibold text-primary-foreground hover:bg-primary-hover",
          closeButton:
            "!left-auto !right-1 !top-1 !size-7 !translate-x-0 !translate-y-0 !border-0 !bg-transparent text-muted-foreground hover:!bg-neutral-100",
        },
      }}
    />
  );
}
