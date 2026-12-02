import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Inbox } from "lucide-react";
import { formatDateTime } from "@/lib/format";
import { isDemo } from "@/server/config";
import { getDb } from "@/server/db";
import { getSession } from "@/server/auth/session";
import { mailboxEmails } from "@/server/demo/mailbox";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Logo } from "@/components/site/logo";

export const metadata: Metadata = { title: "Demo pošta", robots: { index: false, follow: false } };

async function Mailbox() {
  if (!isDemo) notFound();
  const session = await getSession();
  const allowed = [
    ...new Set([...(await mailboxEmails()), ...(session ? [session.email.toLowerCase()] : [])]),
  ];
  const db = await getDb();
  const mails = await db.asSystem((sql) =>
    sql.query<{
      id: string;
      to_email: string;
      subject: string;
      body: string;
      link: string | null;
      created_at: string;
    }>(
      "select id, to_email, subject, body, link, created_at from demo_auth.outbox where to_email = any($1::text[]) order by created_at desc limit 30",
      [allowed],
    ),
  );
  if (!mails.length)
    return (
      <EmptyState
        icon={Inbox}
        title="Žádné e-maily"
        description="Vidíte jen e-maily pro adresy zaregistrované v tomto prohlížeči a pro přihlášený účet. Zaregistrujte se – e-mail se objeví tady."
      />
    );
  return (
    <ul className="flex flex-col gap-4">
      {mails.map((mail) => (
        <li key={mail.id} className="rounded-xl border border-border bg-surface p-5 shadow-xs">
          <p className="text-xs text-muted-foreground">
            Pro {mail.to_email} · {formatDateTime(mail.created_at)}
          </p>
          <p className="mt-1 font-bold text-foreground">{mail.subject}</p>
          <p className="mt-2 text-sm leading-6 whitespace-pre-line text-neutral-700">
            {mail.body.replace(mail.link ?? "§§", "[odkaz níže]")}
          </p>
          {mail.link ? (
            <Button asChild size="sm" className="mt-3">
              <a href={new URL(mail.link).pathname + new URL(mail.link).search}>
                Otevřít odkaz z e-mailu
              </a>
            </Button>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

export default function DemoMailPage() {
  return (
    <main id="obsah" className="container-page flex max-w-2xl flex-col gap-6 py-8">
      <Logo />
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-extrabold tracking-display text-foreground">Demo pošta</h1>
        <p className="text-neutral-700">
          V demu se e-maily neposílají – tady jsou všechny, které by aplikace odeslala.
        </p>
      </div>
      <Suspense fallback={null}>
        <Mailbox />
      </Suspense>
      <Link
        href="/prihlaseni"
        className="text-sm font-semibold text-primary underline underline-offset-4"
      >
        Zpět na přihlášení
      </Link>
    </main>
  );
}
