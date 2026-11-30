import type { Metadata } from "next";
import Link from "next/link";
import { routes } from "@/config/site";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/site/logo";

export const metadata: Metadata = {
  title: "Registrace",
  robots: { index: false, follow: false },
};

/** Zástupná stránka – registrace přijde ve fázi 3 (účty a souhlasy). */
export default function SignupPlaceholder() {
  return (
    <main className="container-page flex min-h-dvh max-w-lg flex-col justify-center gap-6 py-16">
      <Logo />
      <h1 className="text-3xl font-bold tracking-display text-foreground">
        Registraci právě připravujeme
      </h1>
      <p className="text-lg leading-8 text-neutral-700">
        Brzy si tu založíte účet, nahrajete doklady a připravíte balíček pro banku. Údaje z
        kalkulačky si pamatujeme jen v tomto okně prohlížeče.
      </p>
      <Button asChild variant="secondary" className="w-fit">
        <Link href={routes.calculator}>Zpět na kalkulačku</Link>
      </Button>
    </main>
  );
}
