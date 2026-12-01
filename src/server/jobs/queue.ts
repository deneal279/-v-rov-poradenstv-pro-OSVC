import "server-only";
import type { DocType } from "@/lib/documents/types";
import { getDb, type Sql } from "../db";
import { describeError } from "@/lib/security/scrub";
import { runExtractDocumentJob } from "./extract-document";

type JobRow = {
  id: string;
  job_type: "extract_document";
  document_id: string;
  attempts: number;
  max_attempts: number;
  payload: { userType?: DocType | null };
};

export async function enqueueExtraction(
  sql: Sql,
  input: { caseId: string; documentId: string; userType?: DocType | null },
) {
  await sql.query(
    `insert into public.jobs (job_type, case_id, document_id, payload) values ('extract_document', $1, $2, $3::jsonb)`,
    [input.caseId, input.documentId, JSON.stringify({ userType: input.userType ?? null })],
  );
}

/** Zpracuje čekající úlohy. Zámek `for update skip locked` – víc workerů si úlohy nepřebere. */
export async function processJobs(options: { limit?: number } = {}) {
  const db = await getDb();
  const system = <T>(fn: (sql: Sql) => Promise<T>) => db.asSystem(fn);
  let processed = 0;
  for (let i = 0; i < (options.limit ?? 5); i++) {
    const [job] = await system((sql) =>
      sql.query<JobRow>(
        `update public.jobs set status = 'bezi', locked_at = now(), attempts = attempts + 1
          where id = (
            select id from public.jobs
             where (status = 'ceka' and run_after <= now())
                or (status = 'bezi' and locked_at < now() - interval '10 minutes')
             order by run_after
             limit 1
             for update skip locked)
          returning id, job_type, document_id, attempts, max_attempts, payload`,
      ),
    );
    if (!job) break;
    try {
      await runExtractDocumentJob(system, job);
      await system((sql) =>
        sql.query("update public.jobs set status = 'hotovo', last_error = null where id = $1", [
          job.id,
        ]),
      );
    } catch (error) {
      const message = describeError(error).slice(0, 300);
      const giveUp = job.attempts >= job.max_attempts;
      await system(async (sql) => {
        await sql.query(
          `update public.jobs set status = $2, last_error = $3, locked_at = null,
             run_after = now() + make_interval(secs => 30 * power(2, attempts)::int) where id = $1`,
          [job.id, giveUp ? "vzdano" : "ceka", message],
        );
        await sql.query(
          "update public.documents set status = $2, status_detail = $3 where id = $1",
          [
            job.document_id,
            giveUp ? "chyba" : "nahrano",
            giveUp
              ? "Dokument se nepodařilo zpracovat. Zkuste ho nahrát znovu, nebo zadejte hodnoty ručně."
              : null,
          ],
        );
      });
    }
    processed++;
  }
  return processed;
}
