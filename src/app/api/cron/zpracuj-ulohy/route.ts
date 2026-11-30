import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { processJobs } from "@/server/jobs/queue";
import { processTaskReminders } from "@/server/services/advisor";
import { processNotificationEmails } from "@/server/services/notifications";

/** Záložní worker fronty (Vercel Cron). Chráněno tajemstvím CRON_SECRET v hlavičce Authorization. */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const given = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  if (
    !secret ||
    given.length !== expected.length ||
    !timingSafeEqual(Buffer.from(given), Buffer.from(expected))
  )
    return NextResponse.json({ error: "Přístup odepřen" }, { status: 401 });
  const processed = await processJobs({ limit: 10 });
  const reminders = await processTaskReminders();
  const emails = await processNotificationEmails(50);
  return NextResponse.json({ processed, reminders, emails });
}
