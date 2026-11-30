import "server-only";
import { isDemo } from "./config";
import { getDb } from "./db";

/**
 * Odeslání e-mailu. Demo: uloží do falešné schránky (/demo/posta).
 * Produkce: magic linky posílá Supabase Auth; ostatní e-maily (pozvánky) [DOPLNIT e-mailová služba v EU].
 */
export async function sendEmail(message: {
  to: string;
  subject: string;
  body: string;
  link?: string;
}) {
  if (isDemo) {
    const db = await getDb();
    await db.asSystem((sql) =>
      sql.query(
        "insert into demo_auth.outbox (to_email, subject, body, link) values ($1, $2, $3, $4)",
        [message.to.toLowerCase(), message.subject, message.body, message.link ?? null],
      ),
    );
    return;
  }
  // [DOPLNIT] napojení na e-mailovou službu. Do té doby admin předá odkaz pozvánky ručně (zobrazí se po vytvoření).
  console.warn("[e-mail] Služba není nastavená – e-mail nebyl odeslán:", message.subject);
}
