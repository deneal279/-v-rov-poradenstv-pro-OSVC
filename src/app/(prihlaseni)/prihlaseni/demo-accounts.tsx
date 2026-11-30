import Link from "next/link";
import { connection } from "next/server";
import { KeyRound } from "lucide-react";
import { isDemo } from "@/server/config";
import { currentDemoTotp, DEMO_ACCOUNTS, DEMO_PASSWORD } from "@/server/demo/accounts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { demoSignInAsAction } from "../actions";

const roleLabel = { firma: "Firma", poradce: "Poradce", admin: "Admin" } as const;

/** JEN DEMO: smyšlené účty pro proklikání aplikace. */
export async function DemoAccounts() {
  if (!isDemo) return null;
  // Kódy se mění každých 30 s – vždy počítat při požadavku.
  await connection();
  const codes = Object.fromEntries(
    await Promise.all(
      DEMO_ACCOUNTS.filter((a) => a.totpSecret).map(
        async (a) => [a.id, await currentDemoTotp(a.totpSecret!)] as const,
      ),
    ),
  );
  return (
    <section
      aria-labelledby="demo-ucty"
      className="mt-8 rounded-xl border border-dashed border-warning-500 bg-warning-50 p-5"
    >
      <h2 id="demo-ucty" className="flex items-center gap-2 text-base font-bold text-foreground">
        <KeyRound aria-hidden className="size-4 text-warning-700" /> Demo účty se smyšlenými daty
      </h2>
      <p className="mt-1 text-sm text-neutral-700">
        Heslo ke všem:{" "}
        <code className="font-mono font-semibold text-foreground">{DEMO_PASSWORD}</code>. Poradci a
        admin pak zadají kód z 2FA (aktuální kód je níže, platí 30 s – obnovte stránku).{" "}
        <Link
          href="/demo/posta"
          className="font-semibold text-primary underline underline-offset-2"
        >
          Demo pošta
        </Link>
      </p>
      <ul className="mt-4 flex flex-col gap-2">
        {DEMO_ACCOUNTS.map((account) => (
          <li
            key={account.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-surface p-3"
          >
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-foreground">
                {account.name}{" "}
                <Badge
                  tone={
                    account.role === "firma"
                      ? "primary"
                      : account.role === "admin"
                        ? "warning"
                        : "info"
                  }
                >
                  {roleLabel[account.role]}
                </Badge>
              </p>
              <p className="text-xs text-muted-foreground">
                {account.email} · {account.description}
              </p>
              {account.totpSecret ? (
                <p className="mt-0.5 text-xs text-neutral-700">
                  2FA kód teď:{" "}
                  <code className="font-mono font-bold text-foreground nums">
                    {codes[account.id]}
                  </code>
                </p>
              ) : null}
            </div>
            <form action={demoSignInAsAction}>
              <input type="hidden" name="accountId" value={account.id} />
              <Button type="submit" size="sm" variant="secondary">
                Přihlásit
              </Button>
            </form>
          </li>
        ))}
      </ul>
    </section>
  );
}
