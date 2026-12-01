/** Společné typy kontrol v registrech. Žádná kontrola nesmí shodit celý tok – výpadek = "unavailable". */

export type RegistrySource = "ares" | "ares_vr" | "isir" | "dph";

export type UnavailableReason =
  "timeout" | "network" | "http" | "parse" | "service_down" | "rate_limited";

export type CheckOutcome<T> =
  | { status: "ok"; data: T; checkedAt: string }
  | { status: "not_found"; checkedAt: string }
  | { status: "unavailable"; reason: UnavailableReason; checkedAt: string }
  | { status: "not_applicable"; reason: string; checkedAt: string };

export interface RegistryCache {
  get<T>(source: RegistrySource, key: string): Promise<CheckOutcome<T> | null>;
  set<T>(source: RegistrySource, key: string, outcome: CheckOutcome<T>): Promise<void>;
}

export type RegistryDeps = {
  fetch: typeof fetch;
  cache: RegistryCache;
  /** Vrátí false, pokud by požadavek překročil limit služby. */
  allow: (bucket: string) => Promise<boolean>;
  now: () => Date;
  /** Volitelné hlášení výsledku volání (monitoring). */
  report?: (
    source: RegistrySource,
    outcome: "ok" | "error",
    reason: string | null,
    durationMs: number,
  ) => void | Promise<void>;
};

/** TTL: úspěch a „nenalezeno“ 24 h, výpadek jen 5 min (ať to brzy zkusíme znovu). */
export const CACHE_TTL_MS: Record<CheckOutcome<unknown>["status"], number> = {
  ok: 24 * 60 * 60 * 1000,
  not_found: 24 * 60 * 60 * 1000,
  unavailable: 5 * 60 * 1000,
  not_applicable: 24 * 60 * 60 * 1000,
};

export class RegistryError extends Error {
  constructor(
    public reason: UnavailableReason,
    message: string,
  ) {
    super(message);
  }
}
