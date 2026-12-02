import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { homeForRole, safeNext } from "@/lib/session-token";
import { requireSession } from "@/server/auth/session";
import { AuthCardSkeleton } from "../../_components/form-bits";
import { TotpForm } from "../../_components/totp-form";
import { signOutAction } from "../../actions";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Dvoufázové ověření",
  robots: { index: false, follow: false },
};

async function Content({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const session = await requireSession({ roles: ["poradce", "admin"], allowWithoutMfa: true });
  const { next } = await searchParams;
  const target = safeNext(next, homeForRole(session.role));
  if (session.aal === "aal2") redirect(target);
  if (!session.mfaEnrolled)
    redirect(`/prihlaseni/nastaveni-overeni?next=${encodeURIComponent(target)}`);
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <span className="grid size-12 place-items-center rounded-full bg-primary-soft text-primary">
          <ShieldCheck aria-hidden className="size-6" />
        </span>
        <h1 className="text-3xl font-extrabold tracking-display text-foreground">
          Dvoufázové ověření
        </h1>
        <p className="text-[1.0625rem] leading-7 text-neutral-700">
          Pracujete s citlivými daty firem, proto po vás chceme i kód z ověřovací aplikace.
        </p>
      </div>
      <div className="rounded-xl border border-border bg-surface p-5 shadow-sm sm:p-6">
        <TotpForm next={target} />
      </div>
      <form action={signOutAction}>
        <Button type="submit" variant="link">
          Odhlásit se
        </Button>
      </form>
    </div>
  );
}

export default function VerifyPage(props: { searchParams: Promise<{ next?: string }> }) {
  return (
    <Suspense fallback={<AuthCardSkeleton />}>
      <Content searchParams={props.searchParams} />
    </Suspense>
  );
}
