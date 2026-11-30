import Link from "next/link";
import { site } from "@/config/site";
import { cn } from "@/lib/utils";

/** Pracovní značka – [DOPLNIT] finální logo. */
export function Logo({ className }: { className?: string }) {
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
      <span className="text-[1.0625rem]">{site.name}</span>
    </Link>
  );
}
