import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { contrastRatio, parseColorTokens } from "./contrast";

const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");
// Světlé tokeny jen z @theme; tmavý režim poradce = světlé tokeny přepsané blokem data-theme="dark".
const themeBlock = css.slice(css.indexOf("@theme"), css.indexOf("\n}\n", css.indexOf("@theme")));
const darkStart = css.indexOf('html[data-theme="dark"]');
const darkBlock = css.slice(darkStart, css.indexOf("\n}", darkStart));
const t = parseColorTokens(themeBlock);
const dark = parseColorTokens(themeBlock + "\n" + darkBlock);

/** [popředí, pozadí, minimální kontrast, popis] – WCAG 2.2 AA: text 4,5:1, UI prvky a grafika 3:1. */
const pairs: Array<[string, string, number, string]> = [
  // Text na plochách
  ["foreground", "surface", 4.5, "hlavní text na kartě"],
  ["foreground", "background", 4.5, "hlavní text na pozadí stránky"],
  ["muted-foreground", "surface", 4.5, "doplňkový text na kartě"],
  ["muted-foreground", "background", 4.5, "doplňkový text na pozadí"],
  ["muted-foreground", "surface-sunken", 4.5, "doplňkový text na zapuštěné ploše"],
  ["subtle-foreground", "surface", 4.5, "placeholder na kartě"],
  // Primární
  ["primary-foreground", "primary", 4.5, "text primárního tlačítka"],
  ["primary-foreground", "primary-hover", 4.5, "text primárního tlačítka – hover"],
  ["primary", "surface", 4.5, "odkaz na kartě"],
  ["primary", "background", 4.5, "odkaz na pozadí"],
  ["primary-soft-foreground", "primary-soft", 4.5, "text na jemné primární ploše"],
  ["destructive-foreground", "destructive", 4.5, "text destruktivního tlačítka"],
  ["accent-foreground", "accent", 4.5, "text korálového tlačítka"],
  ["accent-foreground", "accent-hover", 4.5, "text korálového tlačítka – hover"],
  ["primary-foreground", "petrol-600", 4.5, "bílý text na tyrkysovém bloku"],
  // Sémantické: text na své jemné ploše i na bílé
  ["success-700", "success-50", 4.5, "úspěch – text na jemné ploše"],
  ["warning-700", "warning-50", 4.5, "varování – text na jemné ploše"],
  ["error-700", "error-50", 4.5, "chyba – text na jemné ploše"],
  ["info-700", "info-50", 4.5, "info – text na jemné ploše"],
  ["error-700", "surface", 4.5, "chybová hláška pod polem"],
  // Netextové prvky (WCAG 1.4.11)
  ["input", "surface", 3, "rámeček inputu na kartě"],
  ["input", "background", 3, "rámeček inputu na pozadí"],
  ["ring", "surface", 3, "focus ring na kartě"],
  ["ring", "background", 3, "focus ring na pozadí"],
  ["success-500", "surface", 3, "graf/ikona úspěch"],
  ["warning-500", "surface", 3, "graf/ikona varování"],
  ["error-500", "surface", 3, "graf/ikona chyba"],
  ["info-500", "surface", 3, "graf/ikona info"],
  ["petrol-500", "surface", 3, "graf primární"],
  ["coral-500", "surface", 3, "korálová ikona na kartě"],
  ["coral-500", "background", 3, "korálová ikona na pozadí"],
];

describe("kontrast barevných tokenů (WCAG 2.2 AA)", () => {
  it.each(pairs)("%s na %s ≥ %s (%s)", (fg, bg, min) => {
    expect(t[fg], `chybí token --color-${fg}`).toMatch(/^#[0-9a-f]{6}$/i);
    expect(t[bg], `chybí token --color-${bg}`).toMatch(/^#[0-9a-f]{6}$/i);
    expect(contrastRatio(t[fg], t[bg])).toBeGreaterThanOrEqual(min);
  });

  const darkPairs = pairs.filter(
    ([fg, bg]) => !fg.startsWith("coral") && !bg.startsWith("petrol-6"),
  );
  it.each(darkPairs)("tmavý režim: %s na %s ≥ %s (%s)", (fg, bg, min) => {
    expect(contrastRatio(dark[fg], dark[bg])).toBeGreaterThanOrEqual(min);
  });

  it("výpočet kontrastu odpovídá referenci (černá/bílá = 21)", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
  });
});
