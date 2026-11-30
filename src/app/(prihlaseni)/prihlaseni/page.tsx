import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { safeNext } from "@/lib/session-token";
import { Alert } from "@/components/ui/alert";
import { AuthHeading } from "../_components/form-bits";
import { DemoAccounts } from "./demo-accounts";
import { LoginForms } from "./login-forms";

export const metadata: Metadata = { title: "Přihlášení", robots: { index: false, follow: false } };

async function Content({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; odhlaseno?: string; chyba?: string }>;
}) {
  const params = await searchParams;
  return (
    <>
      {params.odhlaseno ? (
        <Alert tone="success" className="mb-5" announce="polite">
          Byli jste odhlášeni.
        </Alert>
      ) : null}
      {params.chyba ? (
        <Alert tone="error" className="mb-5" announce="assertive" title="Odkaz už neplatí">
          Přihlašovací odkaz vypršel nebo už byl použitý. Pošlete si prosím nový.
        </Alert>
      ) : null}
      <LoginForms next={safeNext(params.next, "")} />
      <DemoAccounts />
    </>
  );
}

export default function LoginPage(props: {
  searchParams: Promise<{ next?: string; odhlaseno?: string; chyba?: string }>;
}) {
  return (
    <>
      <AuthHeading
        title="Přihlášení"
        text="Pošleme vám odkaz e-mailem. Žádné heslo si pamatovat nemusíte."
      />
      <Suspense fallback={null}>
        <Content searchParams={props.searchParams} />
      </Suspense>
      <p className="mt-6 text-center text-[0.9375rem] text-neutral-700">
        Nemáte účet?{" "}
        <Link
          href="/registrace"
          className="font-semibold text-primary underline underline-offset-4"
        >
          Zaregistrujte se zdarma
        </Link>
      </p>
    </>
  );
}
