import {
  CACHE_TTL_MS,
  RegistryError,
  type CheckOutcome,
  type RegistryDeps,
  type RegistrySource,
} from "./types";

/** fetch s timeoutem; chyby převede na RegistryError s důvodem. */
export async function fetchWithTimeout(
  deps: RegistryDeps,
  url: string,
  init: RequestInit,
  timeoutMs: number,
) {
  try {
    // SSRF: jen pevné adresy registrů a žádné přesměrování jinam.
    return await deps.fetch(url, {
      ...init,
      redirect: "error",
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    const name = (error as Error)?.name;
    if (name === "TimeoutError" || name === "AbortError")
      throw new RegistryError("timeout", `Časový limit ${timeoutMs} ms vypršel`);
    throw new RegistryError("network", (error as Error)?.message ?? "Síťová chyba");
  }
}

/**
 * Obal: cache → limit → dotaz. Každá chyba se převede na „unavailable“ (aplikace pokračuje).
 */
export async function cachedCheck<T>(
  deps: RegistryDeps,
  source: RegistrySource,
  key: string,
  run: () => Promise<CheckOutcome<T>>,
): Promise<CheckOutcome<T>> {
  const hit = await deps.cache.get<T>(source, key).catch(() => null);
  if (hit) return hit;
  const checkedAt = deps.now().toISOString();
  let outcome: CheckOutcome<T>;
  if (!(await deps.allow(`out:${source}`).catch(() => true))) {
    // Limit vůči službě – necachujeme, jen vrátíme výpadek.
    return { status: "unavailable", reason: "rate_limited", checkedAt };
  }
  const started = Date.now();
  try {
    outcome = await run();
  } catch (error) {
    outcome = {
      status: "unavailable",
      reason: error instanceof RegistryError ? error.reason : "parse",
      checkedAt,
    };
  }
  await Promise.resolve(
    deps.report?.(
      source,
      outcome.status === "unavailable" ? "error" : "ok",
      outcome.status === "unavailable" ? outcome.reason : null,
      Date.now() - started,
    ),
  ).catch(() => undefined);
  if (CACHE_TTL_MS[outcome.status] > 0)
    await deps.cache.set(source, key, outcome).catch(() => undefined);
  return outcome;
}

/** Omezení souběžných dotazů na službu (MFČR povoluje max. 4 paralelní – držíme 2). */
export function createSemaphore(max: number) {
  let active = 0;
  const queue: Array<() => void> = [];
  return async function run<T>(fn: () => Promise<T>): Promise<T> {
    if (active >= max) await new Promise<void>((resolve) => queue.push(resolve));
    active += 1;
    try {
      return await fn();
    } finally {
      active -= 1;
      queue.shift()?.();
    }
  };
}
