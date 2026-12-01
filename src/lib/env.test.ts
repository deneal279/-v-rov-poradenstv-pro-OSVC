import { describe, expect, it } from "vitest";
import { checkServerEnv } from "./env";

const real = {
  APP_ENV: "staging",
  NEXT_PUBLIC_SUPABASE_URL: "https://stagingref123.supabase.co",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "a".repeat(40),
  SUPABASE_SERVICE_ROLE_KEY: "b".repeat(40),
  DATABASE_URL: "postgres://u:p@host:6543/postgres",
  APP_URL: "https://staging.example.cz",
  CRON_SECRET: "c".repeat(32),
  SUPABASE_PROJECT_REF: "stagingref123",
  NODE_ENV: "production",
};

describe("proměnné prostředí", () => {
  it("lokální demo stačí bez klíčů", () => {
    expect(checkServerEnv({ DEMO_MODE: "true", NODE_ENV: "development" })).toEqual([]);
  });
  it("produkční běh dema vyžaduje vlastní tajemství a v produkčním prostředí je zakázaný", () => {
    expect(checkServerEnv({ DEMO_MODE: "true", NODE_ENV: "production" }).join()).toMatch(
      /DEMO_SESSION_SECRET/,
    );
    expect(
      checkServerEnv({
        DEMO_MODE: "true",
        NODE_ENV: "production",
        DEMO_SESSION_SECRET: "x".repeat(40),
        APP_ENV: "production",
      }).join(),
    ).toMatch(/zakázané/);
  });
  it("skutečné prostředí: kompletní konfigurace projde", () => {
    expect(checkServerEnv(real)).toEqual([]);
  });
  it("chybějící klíče vypíše jménem, ale bez hodnot", () => {
    const problems = checkServerEnv({
      ...real,
      SUPABASE_SERVICE_ROLE_KEY: undefined,
      CRON_SECRET: "kratke",
    });
    expect(problems.join()).toMatch(/SUPABASE_SERVICE_ROLE_KEY/);
    expect(problems.join()).toMatch(/CRON_SECRET/);
    expect(problems.join()).not.toContain("kratke");
  });
  it("pojistka proti záměně staging/produkce", () => {
    expect(
      checkServerEnv({
        ...real,
        NEXT_PUBLIC_SUPABASE_URL: "https://prodref999.supabase.co",
      }).join(),
    ).toMatch(/záměna/);
  });
  it("testovací přepínače v produkci neprojdou", () => {
    expect(
      checkServerEnv({
        ...real,
        APP_ENV: "production",
        RATE_LIMIT_FACTOR: "100",
        TOTP_REPLAY_PROTECTION: "off",
      }),
    ).toHaveLength(2);
  });
});
