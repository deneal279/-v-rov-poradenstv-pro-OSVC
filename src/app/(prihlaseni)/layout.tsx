import Link from "next/link";
import { routes } from "@/config/site";
import { Logo } from "@/components/site/logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="container-page flex h-16 items-center">
        <Logo />
      </header>
      <main id="obsah" className="container-page flex flex-1 flex-col items-center py-6 sm:py-12">
        <div className="w-full max-w-md">{children}</div>
      </main>
      <footer className="container-page flex flex-wrap justify-center gap-x-5 gap-y-1 py-6 text-sm text-muted-foreground">
        <Link href={routes.privacy} className="hover:text-primary hover:underline">
          Ochrana osobních údajů
        </Link>
        <Link href={routes.terms} className="hover:text-primary hover:underline">
          Podmínky použití
        </Link>
      </footer>
    </div>
  );
}
