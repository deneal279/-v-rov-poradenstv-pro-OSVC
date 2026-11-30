/**
 * Cookieless analytika (Plausible). Žádné cookies, žádné osobní údaje:
 * do vlastností událostí posíláme jen kategorie (účel, úroveň), nikdy částky ani IČO.
 */

export type AnalyticsEvent = "calculator_started" | "calculator_completed" | "signup_started";
export type AnalyticsProps = Record<string, string | number | boolean>;

type PlausibleFn = ((event: string, options?: { props?: AnalyticsProps }) => void) & {
  q?: unknown[][];
};

declare global {
  interface Window {
    plausible?: PlausibleFn;
  }
}

export function track(event: AnalyticsEvent, props?: AnalyticsProps) {
  if (typeof window === "undefined") return;
  if (process.env.NODE_ENV !== "production") {
    console.debug("[analytika]", event, props ?? {});
  }
  // Fronta pro případ, že skript Plausible ještě není načtený (lazyOnload).
  if (!window.plausible) {
    const queue: PlausibleFn = (...args: Parameters<PlausibleFn>) => {
      (queue.q = queue.q ?? []).push(args);
    };
    window.plausible = queue;
  }
  window.plausible(event, props ? { props } : undefined);
}
