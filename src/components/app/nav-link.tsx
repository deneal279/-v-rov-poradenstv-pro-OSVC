"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

/** Odkaz v navigaci aplikace, který zvýrazní aktuální sekci (aria-current="page"). */
export function NavLink({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  // „/firma“ je přehled – aktivní jen pro průvodce a případ, ne pro nastavení.
  const active =
    pathname === href ||
    (pathname.startsWith(href + "/") &&
      !(href.split("/").length === 2 && pathname.startsWith(href + "/nastaveni")));
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        className,
        active &&
          "bg-petrol-50 font-semibold text-petrol-700 hover:bg-petrol-100 hover:text-petrol-800",
      )}
    >
      {children}
    </Link>
  );
}
