# Účty, role, souhlasy a bezpečnost (fáze 3)

## Tři vrstvy ochrany
1. **Proxy** (`src/proxy.ts`) – podle role a 2FA pustí/přesměruje `/firma`, `/poradce`, `/admin`, `/api/moje-data`.
2. **Server** – každá stránka aplikace i každá Server Action volá `requireSession({ roles })` / `assertSession()` (`src/server/auth/session.ts`). UI se nikdy nebere jako ochrana.
3. **Databáze (RLS)** – uživatelské operace běží v transakci `set local role authenticated` + JWT claims (`src/server/db`), stejně jako přes PostgREST. Poradce a admin mají data jen s `aal = aal2` (dvoufázové ověření) **přímo v RLS**.

## Role
| Role | Jak vznikne | Přihlášení | Vidí |
|---|---|---|---|
| firma | veřejná registrace | magic link nebo heslo | jen svou organizaci, firmu, případy |
| poradce | jen pozvánka od admina | heslo + povinné TOTP | jen přiřazené případy (a jejich firmu) |
| admin | jen pozvánka | heslo + povinné TOTP | vše, spravuje pozvánky a přiřazení |

Role určuje databázový trigger (`private.handle_new_user`) podle `app_metadata.invitation_id`, které umí nastavit jen server přes admin API. Co si klient napíše do `user_metadata`, roli nezmění (ověřeno testem).

## Souhlasy
- Texty v `consent_versions` (verzované, publikovanou verzi nejde změnit ani smazat – trigger).
- `consents` je append-only log udělení i odvolání: uživatel, verze, čas, IP, user agent, zdroj. Zapisuje **jen server** (klient nemá INSERT), aby šlo věřit IP a času.
- Typy: `zpracovani_udaju` (povinný), `predani_poradci`, `marketing` (nepovinný, nikdy předzaškrtnutý).
- Při registraci přes magic link se souhlasy uloží do `private.pending_registrations` s IP z odeslání formuláře a zapíšou se po potvrzení e-mailu.
- Odvolání `zpracovani_udaju` = automatická žádost o výmaz.
- Texty jsou zástupné – **[DOPLNIT právníkem]** (`supabase/seed.sql`).

## Moje data (`/firma/nastaveni/moje-data`)
- Export ZIP: `data.json` (profil, organizace, firmy, případy, historie stavů, souhlasy s textem verze, žádosti, audit) + `soubory/` (dokumenty přijdou ve fázi 6).
- Žádost o výmaz → `data_requests` (vyřizuje admin, lhůty **[DOPLNIT právníkem]**).
- Přehled, kdo s daty pracoval (z `audit_log`).

## Audit
`audit_log` je append-only (trigger zakáže UPDATE/DELETE i vlastníkovi). Zapisuje se: přihlášení, 2FA, změny firem/případů/členství/pozvánek/žádostí (triggery), souhlasy, export. Klient smí jen `public.log_view()` pro vlastní zobrazení v rámci svých případů.

## Stavy případu
Mění je jen `public.transition_case_status()` podle tabulky `private.case_transitions` (kdo smí jaký přechod, kdy je povinný důvod). Firma nemá právo na sloupec `status` ani `assigned_advisor_id`.

## Demo režim (`DEMO_MODE=true`)
- Databáze: PGlite (Postgres ve WASM) v paměti serveru – **stejné migrace a RLS** jako produkce, navíc napodobenina schématu `auth` (`supabase/tests/00_supabase_shim.sql`).
- Přihlášení: podepsaná cookie (HMAC), magic linky a TOTP v `demo_auth`, e-maily v `/demo/posta`.
- Smyšlená data: `src/server/demo/` (účty v `/prihlaseni`, heslo `Demo1234!`).
- Po restartu serveru se vše vrátí do výchozího stavu.

## Produkce – co je potřeba doplnit [DOPLNIT]
| Co | Proměnná / místo |
|---|---|
| Supabase projekt v EU | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` |
| Přímé spojení na DB (pooler, transaction mode) | `DATABASE_URL` |
| V Supabase Auth zapnout: e-mail OTP/magic link, heslo, MFA TOTP; redirect URL `/auth/callback` | dashboard Supabase |
| E-mailová služba pro pozvánky | `src/server/email.ts` |
| Rate limiting registrace/přihlášení nad rámec Supabase | – |
| Právní texty souhlasů a lhůty výmazu | `supabase/seed.sql`, právník |

Produkční větev (Supabase) je napsaná podle dokumentace, ale **nebyla spuštěná proti skutečnému projektu** – ověřit při napojení.

## Testy
- `supabase/tests/rls.test.ts` – 83 testů: pro každou tabulku jiná firma, nepřiřazený poradce a poradce bez 2FA data neuvidí ani nezmění; ochrana rolí, append-only, přechody stavů, pozvánky.
- `tests/e2e/auth.spec.ts` – registrace (link i heslo), krok IČO, souhlasy, export ZIP, výmaz, ochrana tras, 2FA, pozvánky, axe.
