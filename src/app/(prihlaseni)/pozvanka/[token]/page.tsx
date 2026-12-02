import type { Metadata } from "next";
import { Suspense } from "react";
import { findInvitation } from "@/server/auth/service";
import { Alert } from "@/components/ui/alert";
import { Stepper } from "@/components/ui/stepper";
import { AuthCardSkeleton } from "../../_components/form-bits";
import { InviteForm } from "./invite-form";

export const metadata: Metadata = { title: "Pozvánka", robots: { index: false, follow: false } };

async function Content({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const invitation = await findInvitation(token);
  if (!invitation) {
    return (
      <Alert tone="error" title="Pozvánka neplatí">
        Odkaz vypršel, byl už použitý nebo ho administrátor zrušil. Požádejte o novou pozvánku.
      </Alert>
    );
  }
  return (
    <>
      <p className="mb-5 text-[1.0625rem] leading-7 text-neutral-700">
        Byli jste pozváni jako{" "}
        <strong className="text-foreground">
          {invitation.role === "admin" ? "administrátor" : "poradce"}
        </strong>
        .
      </p>
      <InviteForm token={token} email={invitation.email} />
    </>
  );
}

export default function InvitePage(props: { params: Promise<{ token: string }> }) {
  return (
    <div className="flex flex-col gap-6">
      <Stepper steps={["Účet", "Dvoufázové ověření"]} current={1} />
      <h1 className="text-3xl font-extrabold tracking-display text-foreground">Aktivace účtu</h1>
      <Suspense fallback={<AuthCardSkeleton />}>
        <Content params={props.params} />
      </Suspense>
    </div>
  );
}
