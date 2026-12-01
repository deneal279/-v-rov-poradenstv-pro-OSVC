/**
 * Lighthouse CI – prahy podle CLAUDE.md: LCP < 2,5 s, CLS < 0,1. INP se v laboratoři měřit nedá,
 * náhradou je Total Blocking Time ≤ 200 ms. Mobilní profil (výchozí v Lighthouse, 4× zpomalené CPU).
 * Spuštění: npm run build && npm run lhci (v CI s DEMO_MODE=true a DEMO_SESSION_SECRET).
 */
const BASE = "http://localhost:3300";

const SHARED = {
  "categories:performance": ["error", { minScore: 0.9 }],
  "categories:accessibility": ["error", { minScore: 0.95 }],
  "categories:best-practices": ["error", { minScore: 0.9 }],
  "categories:seo": ["error", { minScore: 0.9 }],
  "largest-contentful-paint": ["error", { maxNumericValue: 2500, aggregationMethod: "median" }],
  "cumulative-layout-shift": ["error", { maxNumericValue: 0.1, aggregationMethod: "median" }],
  "total-blocking-time": ["error", { maxNumericValue: 200, aggregationMethod: "median" }],
};

module.exports = {
  ci: {
    collect: {
      startServerCommand: "npx next start -p 3300",
      startServerReadyPattern: "Ready|ready",
      url: ["/", "/kalkulacka-uveru", "/uver-pro-osvc", "/prihlaseni", "/registrace"].map(
        (path) => BASE + path,
      ),
      numberOfRuns: 3,
      settings: {
        chromeFlags: "--headless=new --no-sandbox",
        blockedUrlPatterns: ["*plausible.io*"],
      },
    },
    assert: {
      assertMatrix: [
        { matchingUrlPattern: "/(|kalkulacka-uveru|uver-pro-osvc)$", assertions: SHARED },
        {
          // Přihlášení a registrace jsou záměrně noindex – SEO kategorii tam nehodnotíme.
          matchingUrlPattern: "/(prihlaseni|registrace)$",
          assertions: { ...SHARED, "categories:seo": "off" },
        },
      ],
    },
    upload: { target: "filesystem", outputDir: ".lighthouseci" },
  },
};
