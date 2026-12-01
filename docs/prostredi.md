# Prostředí a nasazení

Tři oddělená prostředí. **Každé má vlastní Supabase projekt (EU region) a vlastní klíče** – nic se nesdílí.
Pojistka proti záměně: `SUPABASE_PROJECT_REF` musí odpovídat `NEXT_PUBLIC_SUPABASE_URL`, jinak se server
nespustí (`src/lib/env.ts`, kontrola při startu v `src/instrumentation.ts`).

| | Vývoj | Náhled (PR) | Staging | Produkce |
|---|---|---|---|---|
| Kde | lokálně | Vercel preview | Vercel (prostředí `staging`) | Vercel production, `fra1` |
| Kdy | `npm run dev:demo` | každý pull request | každý push do `main` | po schválení v GitHub prostředí `produkce` |
| Data | smyšlená (PGlite) | smyšlená (PGlite) | testovací Supabase projekt | produkční Supabase projekt |
| `APP_ENV` | `development` | `development` | `staging` (žlutý pruh „Testovací prostředí“) | `production` |
| `DEMO_MODE` | `true` | `true` | `false` | `false` (demo je zakázané) |
| Migrace | automaticky (PGlite) | automaticky (PGlite) | `supabase db push` v pipeline | `supabase db push` v pipeline |
| Skutečné doklady | ne | ne | ne | ano |

Náhledy z pull requestů záměrně běží v demo režimu: nikdy se nedotknou skutečné databáze a nové migrace z větve
se otestují na PGlite. Seed se smyšlenými daty (`supabase/seed.sql`) se do skutečných databází **nenahrává**.

## Pipeline (`.github/workflows`)

- `ci.yml` (každý PR i `main`): typecheck, lint, formát, unit + RLS testy, kontrola obsahu, sken tajemství,
  `npm audit`, E2E (mobil + desktop + axe), build, rozpočet velikosti JS, Lighthouse CI.
- `deploy.yml`: PR → náhled s odkazem v PR; `main` → staging (migrace, deploy, `/api/zdravi`) → produkce
  (čeká na schválení, migrace, deploy, `/api/zdravi`). Produkce se nasazuje **jen z `main`**.

Doporučené nastavení GitHubu: ochrana větve `main` (povinný PR a zelené CI), prostředí `produkce` s povinnými
schvalovateli a omezením na větev `main`.

## Tajné hodnoty

| Kde | Název | Poznámka |
|---|---|---|
| GitHub (repo) | `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` | token s nejmenším rozsahem (jen tento projekt) |
| GitHub prostředí `nahled` | `DEMO_SESSION_SECRET`, `STORAGE_URL_SECRET` | `openssl rand -hex 32` |
| GitHub prostředí `staging` | `SUPABASE_DB_URL` | připojení k databázi **staging** projektu (jen pro migrace) |
| GitHub prostředí `produkce` | `SUPABASE_DB_URL`; proměnná `APP_URL` | produkční projekt; schvalovatelé povinní |
| Vercel `staging` / `production` | `APP_ENV`, `APP_URL`, `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_PROJECT_REF`, `DATABASE_URL`, `CRON_SECRET`, `STORAGE_URL_SECRET`, `ANTHROPIC_API_KEY`, `SENTRY_DSN`, `ALERT_EMAIL`, `NEXT_PUBLIC_PLAUSIBLE_DOMAIN` | každé prostředí jiné hodnoty |

Klíče nikdy nepatří do kódu ani do `NEXT_PUBLIC_*` (kromě veřejné URL a anon klíče Supabase).

**Pozor:** build a běh musí mít stejné `DEMO_MODE` a `APP_ENV`. Statická část stránek se vykreslí při buildu;
odlišné prostředí za běhu způsobí chybu hydratace (zjištěno Lighthouse CI, viz CHANGELOG).

## [OVĚŘIT] / [DOPLNIT]

- [OVĚŘIT] Vlastní prostředí `staging` ve Vercelu (custom environments podle tarifu); jinak Preview s vlastní větví.
- [OVĚŘIT] Aktuální hlavní verze Vercel CLI v `deploy.yml`.
- [DOPLNIT] Názvy Supabase projektů a jejich ref, kdo schvaluje produkční nasazení.
- [DOPLNIT] Služba pro hlídání dostupnosti (`/api/zdravi` každou minutu, např. Better Stack / UptimeRobot s EU daty).
