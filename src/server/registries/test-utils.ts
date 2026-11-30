import type { CheckOutcome, RegistryDeps, RegistrySource } from "./types";

/** Závislosti pro testy: paměťová cache, nastavitelný fetch a limit. */
export function testDeps(fetchImpl: typeof fetch, options: { allow?: boolean } = {}) {
  const store = new Map<string, CheckOutcome<unknown>>();
  const calls: string[] = [];
  const deps: RegistryDeps = {
    fetch: (async (input: RequestInfo | URL, init?: RequestInit) => {
      calls.push(String(input));
      return fetchImpl(input, init);
    }) as typeof fetch,
    now: () => new Date("2026-11-30T10:00:00Z"),
    allow: async () => options.allow ?? true,
    cache: {
      async get<T>(source: RegistrySource, key: string) {
        return (store.get(`${source}:${key}`) as CheckOutcome<T>) ?? null;
      },
      async set<T>(source: RegistrySource, key: string, outcome: CheckOutcome<T>) {
        store.set(`${source}:${key}`, outcome as CheckOutcome<unknown>);
      },
    },
  };
  return { deps, store, calls };
}

export const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });
export const xml = (data: string, status = 200) =>
  new Response(data, { status, headers: { "content-type": "text/xml" } });
export const timeout = () =>
  Promise.reject(
    Object.assign(new Error("The operation was aborted due to timeout"), { name: "TimeoutError" }),
  );
