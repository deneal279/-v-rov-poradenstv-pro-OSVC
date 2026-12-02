import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { MailCheck } from "lucide-react";
import { isDemo } from "@/server/config";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Zkontrolujte e-mail",
  robots: { index: false, follow: false },
};

async function Content({
  searchParams,
}: {
  searchParams: Promise<{ email?: string; prihlaseni?: string }>;
}) {
  const { email } = await searchParams;
  return (
    <div className="flex flex-col items-start gap-5">
      <span className="grid size-14 place-items-center rounded-full bg-primary-soft text-primary">
        <MailCheck aria-hidden className="size-7" />
      </span>
      <h1 className="text-3xl font-extrabold tracking-display text-foreground">
        Zkontrolujte e-mail
      </h1>
      <p className="text-[1.0625rem] leading-7 text-neutral-700">
        Poslali jsme přihlašovací odkaz na{" "}
        <strong className="text-foreground">{email ?? "váš e-mail"}</strong>. Klikněte na něj a
        budete rovnou u dalšího kroku. Odkaz platí 1 hodinu.
      </p>
      {isDemo ? (
        <Alert tone="info" title="Demo režim">
          E-maily se neposílají doopravdy. Najdete je v demo poště.
          <div className="mt-3">
            <Button asChild size="sm">
              <Link href="/demo/posta">Otevřít demo poštu</Link>
            </Button>
          </div>
        </Alert>
      ) : null}
      <p className="text-sm text-muted-foreground">
        Nic nepřišlo? Zkontrolujte složku Hromadné nebo Spam, případně{" "}
        <Link
          href="/prihlaseni"
          className="font-semibold text-primary underline underline-offset-4"
        >
          pošlete odkaz znovu
        </Link>
        .
      </p>
    </div>
  );
}

export default function SentPage(props: {
  searchParams: Promise<{ email?: string; prihlaseni?: string }>;
}) {
  return (
    <Suspense fallback={null}>
      <Content searchParams={props.searchParams} />
    </Suspense>
  );
}
