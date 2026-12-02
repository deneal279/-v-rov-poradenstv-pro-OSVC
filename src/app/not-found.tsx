import Link from "next/link";
import { routes } from "@/config/site";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/site/logo";

export default function NotFound() {
  return (
    <main className="container-page flex min-h-dvh max-w-lg flex-col justify-center gap-6 py-16">
      <Logo />
      <p className="text-sm font-semibold text-primary">Chyba 404</p>
      <h1 className="text-3xl font-extrabold tracking-display text-foreground">
        Tahle stránka neexistuje
      </h1>
      <p className="text-lg leading-8 text-neutral-700">
        Možná byla přesunutá, nebo je v odkazu překlep.
      </p>
      <div className="flex flex-wrap gap-3">
        <Button asChild>
          <Link href={routes.calculator}>Spočítat úvěr</Link>
        </Button>
        <Button asChild variant="secondary">
          <Link href="/">Na úvod</Link>
        </Button>
      </div>
    </main>
  );
}
