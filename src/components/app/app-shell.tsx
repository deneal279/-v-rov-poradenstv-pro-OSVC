import { Suspense } from "react";
import { LogOut } from "lucide-react";
import { getSession } from "@/server/auth/session";
import { signOutAction } from "@/app/(prihlaseni)/actions";
import { Logo } from "@/components/site/logo";
import { NavLink } from "./nav-link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

type NavItem = { href: string; label: string };

const navByRole: Record<string, NavItem[]> = {
  firma: [
    { href: "/firma", label: "Můj úvěr" },
    { href: "/firma/nastaveni/moje-data", label: "Moje data" },
  ],
  poradce: [{ href: "/poradce", label: "Moje případy" }],
  admin: [
    { href: "/admin", label: "Přehled" },
    { href: "/admin/pozvanky", label: "Pozvánky" },
    { href: "/admin/pripady", label: "Případy" },
    { href: "/admin/pravidla", label: "Pravidla" },
    { href: "/admin/banky", label: "Poskytovatelé" },
    { href: "/admin/trychtyr", label: "Trychtýř" },
    { href: "/admin/provoz", label: "Provoz" },
  ],
};

const roleLabel = { firma: null, poradce: "Poradce", admin: "Admin" } as const;

async function UserArea() {
  const session = await getSession();
  if (!session) return null;
  const nav = navByRole[session.role] ?? [];
  // Dlouhá navigace (admin) se do hlavičky vejde až na širokém displeji.
  const wide = nav.length > 3;
  return (
    <div className="flex min-w-0 items-center gap-1 sm:gap-3">
      <nav aria-label="Aplikace" className={wide ? "hidden xl:block" : "block"}>
        <ul className="flex gap-1">
          {nav.map((item) => (
            <li key={item.href}>
              <NavLink
                href={item.href}
                className="block rounded-md px-2.5 py-2.5 text-sm font-medium whitespace-nowrap text-neutral-700 hover:bg-neutral-100 hover:text-foreground sm:px-3 sm:text-[0.9375rem]"
              >
                {item.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      {roleLabel[session.role] ? <Badge tone="info">{roleLabel[session.role]}</Badge> : null}
      <span className="hidden max-w-48 truncate text-sm text-muted-foreground md:inline">
        {session.email}
      </span>
      <form action={signOutAction}>
        <Button type="submit" variant="ghost" size="sm" aria-label="Odhlásit se">
          <LogOut aria-hidden /> <span className="hidden sm:inline">Odhlásit</span>
        </Button>
      </form>
    </div>
  );
}

async function MobileNav() {
  const session = await getSession();
  if (!session) return null;
  const nav = navByRole[session.role] ?? [];
  // Krátká navigace je přímo v hlavičce; samostatný řádek jen pro dlouhou (admin).
  if (nav.length <= 3) return null;
  return (
    <nav aria-label="Aplikace (mobil)" className="border-t border-border xl:hidden">
      <ul className="container-page flex gap-1 overflow-x-auto py-1.5">
        {nav.map((item) => (
          <li key={item.href}>
            <NavLink
              href={item.href}
              className="block rounded-md px-3 py-2 text-sm font-medium whitespace-nowrap text-neutral-700 hover:bg-neutral-100"
            >
              {item.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-border bg-surface">
        <div className="container-page flex h-16 items-center justify-between gap-2 sm:gap-4">
          <Logo compactOnMobile />
          <Suspense fallback={<Skeleton className="h-8 w-40" />}>
            <UserArea />
          </Suspense>
        </div>
        <Suspense fallback={null}>
          <MobileNav />
        </Suspense>
      </header>
      <main id="obsah" className="flex-1">
        {children}
      </main>
    </div>
  );
}
