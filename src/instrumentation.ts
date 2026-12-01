/**
 * Start serveru: kontrola proměnných prostředí (spadne hned, ne až při prvním požadavku)
 * a hlášení serverových chyb do Sentry (bez osobních údajů).
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { assertServerEnv } = await import("./lib/env");
    assertServerEnv(process.env);
  }
}

export async function onRequestError(error: unknown, request: { path: string }) {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { captureException } = await import("./server/telemetry/sentry");
  await captureException(error, { path: request.path.split("?")[0], tags: { where: "server" } });
}
