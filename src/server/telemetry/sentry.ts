import "server-only";
import { randomUUID } from "node:crypto";
import { describeError, scrubSentryEvent } from "@/lib/security/scrub";

/**
 * Minimální odesílání do Sentry přes HTTP API (bez SDK). Bez SENTRY_DSN nic nedělá.
 * Každá událost projde čištěním osobních údajů (scrubSentryEvent). Region EU: DSN z EU projektu (*.de.sentry.io).
 */
function parseDsn(dsn: string | undefined) {
  if (!dsn) return null;
  try {
    const u = new URL(dsn);
    const projectId = u.pathname.replace(/^\//, "");
    if (!u.username || !projectId) return null;
    return {
      key: u.username,
      endpoint: `${u.protocol}//${u.host}/api/${projectId}/envelope/`,
      dsn,
    };
  } catch {
    return null;
  }
}

type Level = "error" | "warning" | "info";

async function send(event: Record<string, unknown>) {
  const target = parseDsn(process.env.SENTRY_DSN);
  if (!target) return false;
  const eventId = randomUUID().replace(/-/g, "");
  const body = scrubSentryEvent({
    event_id: eventId,
    timestamp: Date.now() / 1000,
    platform: "node",
    environment: process.env.APP_ENV ?? process.env.VERCEL_ENV ?? "development",
    release: process.env.VERCEL_GIT_COMMIT_SHA,
    ...event,
  } as Parameters<typeof scrubSentryEvent>[0]);
  const envelope = [
    JSON.stringify({ event_id: eventId, sent_at: new Date().toISOString(), dsn: target.dsn }),
    JSON.stringify({ type: "event" }),
    JSON.stringify(body),
  ].join("\n");
  try {
    const res = await fetch(target.endpoint, {
      method: "POST",
      headers: {
        "content-type": "application/x-sentry-envelope",
        "x-sentry-auth": `Sentry sentry_version=7, sentry_key=${target.key}, sentry_client=uverova-pripravenost/1.0`,
      },
      body: envelope,
      signal: AbortSignal.timeout(3000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export function captureException(
  error: unknown,
  context: { tags?: Record<string, string>; path?: string } = {},
) {
  const e = error instanceof Error ? error : new Error(String(error));
  return send({
    level: "error",
    exception: { values: [{ type: e.name, value: describeError(e) }] },
    tags: context.tags,
    request: context.path ? { url: context.path } : undefined,
  });
}

export function captureMessage(
  message: string,
  level: Level = "warning",
  tags?: Record<string, string>,
) {
  return send({ level, message, tags });
}
