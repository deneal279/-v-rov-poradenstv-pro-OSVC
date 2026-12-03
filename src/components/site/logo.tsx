import Link from "next/link";
import { site } from "@/config/site";
import { cn } from "@/lib/utils";

/** Pracovní značka – [DOPLNIT] finální logo. */
export function Logo({
  className,
  compactOnMobile = false,
}: {
  className?: string;
  /** Jen značka bez názvu: `true` do sm (aplikace), `"xs"` pod 360 px (veřejný web). */
  compactOnMobile?: boolean | "xs";
}) {
  return (
    <Link
      href="/"
      className={cn(
        "inline-flex items-center gap-2 rounded-sm font-bold tracking-heading text-foreground",
        className,
      )}
    >
      <svg aria-hidden viewBox="0 0 32 32" className="size-8 shrink-0">
        <rect width="32" height="32" rx="9" className="fill-primary" />
        <path
          d="M9 21.5 14 16l3.5 3.5L23 12"
          fill="none"
          stroke="white"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="23" cy="12" r="2.2" className="fill-petrol-200" />
      </svg>
      <span
        className={cn(
          "text-[1.0625rem]",
          compactOnMobile === true && "sr-only sm:not-sr-only",
          // Na velmi úzkých telefonech (< 360 px) jen značka, aby se vešlo menu a výzva.
          compactOnMobile === "xs" && "max-[359px]:sr-only",
        )}
      >
        {site.name}
      </span>
    </Link>
  );
}
