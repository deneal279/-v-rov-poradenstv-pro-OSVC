/** Výpočet kontrastu podle WCAG 2.x (relativní jas sRGB). */

function channel(value: number) {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(hex: string) {
  const clean = hex.replace("#", "");
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrastRatio(a: string, b: string) {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Načte `--color-*: #hex` z CSS (včetně aliasů přes var()). */
export function parseColorTokens(css: string): Record<string, string> {
  const raw: Record<string, string> = {};
  for (const match of css.matchAll(/--color-([\w-]+):\s*([^;]+);/g)) {
    raw[match[1]] = match[2].trim();
  }
  const resolve = (value: string, depth = 0): string => {
    const ref = value.match(/^var\(--color-([\w-]+)\)$/);
    if (!ref || depth > 5) return value;
    return resolve(raw[ref[1]] ?? value, depth + 1);
  };
  return Object.fromEntries(Object.entries(raw).map(([key, value]) => [key, resolve(value)]));
}
