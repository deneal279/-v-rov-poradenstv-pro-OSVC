import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.PORT ?? 3100);

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "off",
    locale: "cs-CZ",
    timezoneId: "Europe/Prague",
  },
  projects: [
    { name: "mobil", use: { ...devices["Pixel 7"] } },
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 900 } },
    },
  ],
  webServer: {
    command: `npx next dev --port ${PORT}`,
    // E2E běží v demo režimu: smyšlená data, PGlite, falešná pošta.
    // RATE_LIMIT_FACTOR: testy se přihlašují mnohokrát ze stejného stroje (v produkci 1).
    // TOTP_REPLAY_PROTECTION off: paralelní testy se přihlašují stejným kódem (ochrana je otestovaná zvlášť).
    env: { DEMO_MODE: "true", RATE_LIMIT_FACTOR: "100", TOTP_REPLAY_PROTECTION: "off" },
    url: `http://localhost:${PORT}/design`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
