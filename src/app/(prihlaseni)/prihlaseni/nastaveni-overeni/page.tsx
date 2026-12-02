import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { homeForRole, safeNext } from "@/lib/session-token";
import { requireSession } from "@/server/auth/session";
import { Stepper } from "@/components/ui/stepper";
import { AuthCardSkeleton } from "../../_components/form-bits";
import { TotpEnrollment } from "./enroll";

export const metadata: Metadata = {
  title: "Nastavení dvoufázového ověření",
  robots: { index: false, follow: false },
};

async function Content({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const session = await requireSession({ roles: ["poradce", "admin"], allowWithoutMfa: true });
  const { next } = await searchParams;
  const target = safeNext(next, homeForRole(session.role));
  if (session.mfaEnrolled) redirect(`/prihlaseni/overeni?next=${encodeURIComponent(target)}`);
  return <TotpEnrollment next={target} />;
}

export default function EnrollPage(props: { searchParams: Promise<{ next?: string }> }) {
  return (
    <div className="flex flex-col gap-6">
      <Stepper steps={["Účet", "Dvoufázové ověření"]} current={2} nextHint="Dál: vaše případy" />
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-extrabold tracking-display text-foreground">
          Nastavte dvoufázové ověření
        </h1>
        <p className="text-[1.0625rem] leading-7 text-neutral-700">
          Pro poradce a administrátory je povinné. Chrání data firem, i kdyby někdo zjistil vaše
          heslo.
        </p>
      </div>
      <Suspense fallback={<AuthCardSkeleton />}>
        <Content searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}
