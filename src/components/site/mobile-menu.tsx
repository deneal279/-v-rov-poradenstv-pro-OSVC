"use client";

import * as React from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";

/**
 * Mobilní menu jako <details>: funguje i bez JavaScriptu. S JS se zavře po výběru odkazu,
 * kliknutí mimo nebo klávese Escape (fokus se vrátí na tlačítko).
 */
export function MobileMenu({ items }: { items: { href: string; label: string }[] }) {
  const ref = React.useRef<HTMLDetailsElement>(null);

  React.useEffect(() => {
    const close = (focus = false) => {
      const el = ref.current;
      if (!el?.open) return;
      el.open = false;
      if (focus) el.querySelector("summary")?.focus();
    };
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close(true);
    };
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <details ref={ref} className="group relative lg:hidden">
      <summary
        className="grid size-11 cursor-pointer list-none place-items-center rounded-md text-foreground hover:bg-neutral-100 [&::-webkit-details-marker]:hidden"
        aria-label="Menu"
      >
        <Menu aria-hidden className="size-6 group-open:hidden" />
        <X aria-hidden className="hidden size-6 group-open:block" />
      </summary>
      <nav
        aria-label="Menu"
        className="absolute top-full right-0 mt-2 w-64 rounded-xl border border-border bg-surface p-2 shadow-lg"
      >
        <ul className="flex flex-col">
          {items.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                onClick={() => {
                  if (ref.current) ref.current.open = false;
                }}
                className="flex min-h-11 items-center rounded-md px-3 text-base font-medium text-foreground hover:bg-neutral-100"
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </details>
  );
}
