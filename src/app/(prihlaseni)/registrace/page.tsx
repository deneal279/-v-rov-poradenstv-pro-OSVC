import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { currentConsentVersions } from "@/server/services/consents";
import { AuthCardSkeleton, AuthHeading } from "../_components/form-bits";
import { RegistrationForm } from "./registration-form";

export const metadata: Metadata = { title: "Registrace", robots: { index: false, follow: false } };

async function Form() {
  const versions = await currentConsentVersions();
  return (
    <RegistrationForm
      processing={{
        version: versions.zpracovani_udaju.version,
        body: versions.zpracovani_udaju.body_md,
      }}
      marketing={{ version: versions.marketing.version, body: versions.marketing.body_md }}
    />
  );
}

export default function RegistrationPage() {
  return (
    <>
      <AuthHeading
        title="Připravte si podklady zdarma"
        text="Stačí e-mail a jméno. Registrace zabere minutu, heslo nepotřebujete."
      />
      <Suspense fallback={<AuthCardSkeleton />}>
        <Form />
      </Suspense>
      <p className="mt-6 text-center text-[0.9375rem] text-neutral-700">
        Už máte účet?{" "}
        <Link
          href="/prihlaseni"
          className="font-semibold text-primary underline underline-offset-4"
        >
          Přihlaste se
        </Link>
      </p>
    </>
  );
}
