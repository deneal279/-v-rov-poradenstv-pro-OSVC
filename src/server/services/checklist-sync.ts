import "server-only";
import type { Sql } from "../db";

/** Stav položek checklistu podle nahraných dokumentů (jen systémově, po kontrole oprávnění). */
export async function syncChecklist(sql: Sql, caseId: string) {
  await sql.query(
    `update public.checklist_items ci set status = case
        when exists (select 1 from public.documents d where d.case_id = ci.case_id and d.doc_type = ci.doc_type and d.status <> 'chyba')
          then 'nahrano' else 'chybi' end
      where ci.case_id = $1 and ci.status <> 'nepotrebuji'`,
    [caseId],
  );
}
