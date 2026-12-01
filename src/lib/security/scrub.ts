/**
 * Odstranění citlivých údajů z textů do logů a monitoringu (Sentry `beforeSend`).
 * Do logů nepatří: e-maily, telefony, rodná čísla, čísla účtů/IBAN, tokeny a klíče, obsah dokumentů.
 */
const RULES: Array<[RegExp, string]> = [
  [/\bsk-ant-[A-Za-z0-9_-]{10,}/g, "[klíč]"],
  [/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{5,}/g, "[jwt]"],
  [
    /\b(bearer|token|secret|password|heslo|apikey|api_key)(["'\s:=]+)[^\s"',;]{6,}/gi,
    "$1$2[skryto]",
  ],
  [/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[e-mail]"],
  [/\bCZ\d{2}(?:\s?\d{4}){5}\b/gi, "[iban]"],
  [/\b(?:\d{1,6}-)?\d{2,10}\/\d{4}\b/g, "[účet]"],
  [/\b\d{6}\/?\d{3,4}\b/g, "[rodné číslo]"],
  [/(?:\+420\s?)?\b\d{3}\s?\d{3}\s?\d{3}\b/g, "[telefon]"],
];

export function scrub(text: string, maxLength = 500): string {
  let out = text;
  for (const [re, repl] of RULES) out = out.replace(re, repl);
  return out.length > maxLength ? `${out.slice(0, maxLength)}…` : out;
}

/** Bezpečný popis chyby pro log: jen typ a vyčištěná zpráva, bez stack trace s daty. */
export function describeError(error: unknown) {
  if (error instanceof Error) return `${error.name}: ${scrub(error.message)}`;
  return scrub(String(error));
}

/** Pro Sentry: `Sentry.init({ beforeSend: scrubSentryEvent })` – vyčistí zprávy, URL a výjimky, zahodí cookies a těla požadavků. */
export function scrubSentryEvent<
  T extends {
    message?: string;
    request?: {
      cookies?: unknown;
      data?: unknown;
      headers?: Record<string, string>;
      url?: string;
      query_string?: unknown;
    };
    exception?: { values?: Array<{ value?: string }> };
    user?: unknown;
    breadcrumbs?: Array<{ message?: string }>;
  },
>(event: T): T {
  if (event.message) event.message = scrub(event.message);
  if (event.request) {
    delete event.request.cookies;
    delete event.request.data;
    delete event.request.query_string;
    if (event.request.headers) {
      for (const h of Object.keys(event.request.headers))
        if (/cookie|authorization|x-forwarded-for/i.test(h)) delete event.request.headers[h];
    }
    if (event.request.url)
      event.request.url = event.request.url.replace(
        /\/api\/soubory\/[^/?#]+/,
        "/api/soubory/[token]",
      );
  }
  for (const ex of event.exception?.values ?? []) if (ex.value) ex.value = scrub(ex.value);
  for (const b of event.breadcrumbs ?? []) if (b.message) b.message = scrub(b.message);
  delete event.user;
  return event;
}
