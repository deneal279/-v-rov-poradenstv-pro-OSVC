# Bezpečnostní audit (fáze 11)

Datum: 1. 12. 2026 · Rozsah: celá aplikace (veřejný web, firma, poradce, admin, API, databáze, AI, PDF, demo režim) · Metoda: revize kódu a databáze, automatické testy útoků, sken tajemství a závislostí. **Nejde o nezávislý penetrační test** – ten doporučuji před spuštěním (viz konec).

Závažnost: **Vysoká** = zneužitelné bez zvláštních podmínek, únik dat nebo převzetí účtu · **Střední** = zneužitelné za určitých podmínek nebo výrazné náklady · **Nízká** = obrana do hloubky, drobný únik.

## Souhrn nálezů

| ID | Oblast | Nález | Závažnost | Stav |
| --- | --- | --- | --- | --- |
| SEC-01 | Přihlášení | Bez limitu pokusů: heslo, 2FA kód (6 číslic), odkaz e-mailem, registrace, pozvánky | Vysoká | Opraveno |
| SEC-02 | Přesměrování | Otevřené přesměrování po přihlášení přes `?next=/%09/zly.cz` | Střední | Opraveno |
| SEC-03 | Tajné klíče | Veřejné záložní tajemství demo session v repozitáři → na veřejném demu podvrh přihlášení za admina | Vysoká | Opraveno |
| SEC-04 | Injection | CSV export ESG: vložení vzorce do Excelu (CSV injection) | Střední | Opraveno |
| SEC-05 | HTTP hlavičky | Chyběly CSP, HSTS, X-Frame-Options, Referrer-Policy, Permissions-Policy | Střední | Opraveno |
| SEC-06 | CSRF | API pro nahrání spoléhalo jen na SameSite=Lax | Nízká | Opraveno |
| SEC-07 | AI | Bez stropu počtu volání a nákladů AI na případ/uživatele | Střední | Opraveno |
| SEC-08 | Dostupnost | Bez AI (výpadek, limit) dokument „Doplňte ručně“ bez polí k vyplnění | Nízká | Opraveno |
| SEC-09 | Logy | Chybové zprávy do logu a DB bez čištění; chyba 2FA vracela interní text uživateli | Nízká | Opraveno |
| SEC-10 | SSRF | Volání registrů následovalo přesměrování; IČO kontrolováno jen v akci | Nízká | Opraveno |
| SEC-11 | Audit | `log_view` umožnil přihlášenému zapsat audit o cizím objektu | Nízká | Opraveno |
| SEC-12 | Retence | Technická data (limity, cache, staré notifikace a úlohy) se nemazala | Nízká | Opraveno |
| SEC-13 | Databáze | Funkce ve schématu `private` měly výchozí EXECUTE pro všechny | Nízká | Opraveno |
| SEC-14 | RLS | Poradce bez 2FA viděl vlastní upozornění (názvy firem a souborů) | Nízká | Opraveno |
| SEC-15 | Vstupy | Pravidla výpočtu (admin) bez limitu velikosti | Nízká | Opraveno |
| SEC-16 | Závislosti | Zastaralé patch verze (React 19.3.0, Supabase, SDK) | Info | Aktualizováno |
| SEC-20 | CSP | `script-src 'unsafe-inline'` (Next.js vkládá inline skripty) | Střední | Přijaté riziko, plán níže |
| SEC-21 | Demo | Veřejné demo účty se známými hesly a 2FA tajemstvími | Info | Záměr dema, jen smyšlená data |
| SEC-22 | Upload | `request.formData()` načte celé tělo do paměti; bez `content-length` (chunked) se limit velikosti uplatní až po načtení | Nízká | Přijaté riziko – limit těla hostingu (Vercel ~4,5 MB); přímé nahrání do Storage viz docs/dokumenty.md |
| SEC-23 | Přihlášení | Demo registrace prozradila existující účet („S tímto e-mailem už účet máte“) | Nízká | Opraveno (2. kolo) |
| SEC-24 | Demo | **Demo pošta ukazovala všem návštěvníkům všechny e-maily vč. přihlašovacích odkazů** → převzetí účtu testera na veřejném demu | Vysoká (pro veřejné demo) | Opraveno (2. kolo) |
| SEC-25 | 2FA | Demo TOTP: stejný kód šel použít opakovaně během platnosti | Nízká | Opraveno (2. kolo; produkci řeší Supabase Auth) |
| SEC-26 | Audit / GDPR | Člen firmy četl z auditu IP adresy poradců, adminů a kolegů (a export „Moje data“ je vydával) | Střední | Opraveno (2. kolo) |

Bez nálezu: SQL injection (všude parametrizované dotazy – ověřeno vyhledáním), XSS (React escapuje; `dangerouslySetInnerHTML` jen u JSON‑LD s escapováním `<`, skriptu motivu bez vstupu a QR kódu generovaného serverem), IDOR (ověřeno RLS i E2E), únik dat jiných firem do AI, tajné klíče v klientském kódu a v historii gitu, `npm audit` (0 zranitelností).

---

## 1. RLS a úložiště

**Stav:** RLS je zapnuté na všech 29 tabulkách v `public` (4 technické tabulky ve schématu `private` nejsou přes API dostupné vůbec), každá má aspoň jednu politiku, pohledy (`confirmed_values`, `consent_state`) běží s právy volajícího (`security_invoker`), všechny `security definer` funkce mají pevný `search_path`.

**Testy** (`supabase/tests/rls.test.ts`, 160 testů, PGlite se stejnými migracemi jako produkce):
- pro každou tabulku zvlášť: jiná firma, nepřiřazený poradce, poradce bez 2FA a anonym nevidí, nezmění ani nesmaže data cizí firmy; firma nemění chráněné sloupce (stav, hodnoty AI, role);
- **automatická kontrola všech tabulek** s `case_id` / `organization_id` (nová tabulka se zkontroluje sama): čtení, `update`, `delete` pro všechny cizí role a pro `anon` → 0 řádků;
- **přímé volání Supabase API z prohlížeče** = dotazy jako role `anon` / `authenticated` s JWT (přesně to dělá PostgREST): `anon` má jediný grant (čtení publikovaných textů souhlasů), nesmí spustit žádnou funkci, nemá přístup ke schématu `private`; `authenticated` smí spustit jen pomocné funkce politik a `transition_case_status` / `assign_case_advisor` / `log_view` (všechny ověřují oprávnění uvnitř);
- týmy: vedoucí týmu vidí případy týmu, člen ne;
- append-only: audit, souhlasy, historie stavů, výsledky, balíčky, rozhodnutí o účelu.

**Úložiště:** bucket `documents` je privátní a **nemá žádné politiky pro klienty** – nahrává i čte jen server (service role) po kontrole přes RLS na tabulce `documents`; přístup jen přes podepsané odkazy s platností 60 s, každé vydání se zapisuje do auditu. V demu podepisuje odkazy HMAC (`/api/soubory/[token]`), test podvrženého a prošlého tokenu je v E2E.
**[OVĚŘIT na skutečném Supabase]** (v PGlite schéma `storage` není): spustit `select * from pg_policies where schemaname = 'storage';` → žádné politiky pro `documents`; `select public from storage.buckets where id = 'documents';` → `false`; zkusit `GET /storage/v1/object/documents/...` s anon klíčem a s JWT firmy → 400/404.

## 2. Server Actions a API trasy

- **Autorizace:** statický test `src/lib/security/authorization.test.ts` projde všech 8 souborů Server Actions a 10 API tras: každá exportovaná akce/handler volá `requireSession`/`assertSession`, nebo je na seznamu veřejných vstupů s popsanou ochranou (registrace, přihlášení, aktivace pozvánky, podepsané soubory, demo vzory, cron s tajemstvím, callback Supabase). Nová trasa bez kontroly test shodí.
- **Validace:** každý vstup přes Zod (nebo pevný seznam / kontrolní součet IČO / schéma pravidel); test hlídá i to.
- **IDOR:** ID v URL se nikdy nepoužije bez RLS – cizí dokument, balíček, případ → 404 (E2E `dokumenty.spec.ts`, `balicek.spec.ts`, `poradce.spec.ts`, `bezpecnost.spec.ts`).
- **Proxy** (`src/proxy.ts`) je jen první vrstva; druhá je kontrola v každé stránce/akci, třetí RLS.

## 3. OWASP Top 10

| Riziko | Stav |
| --- | --- |
| Přístupová práva (A01) | RLS + serverová kontrola + testy (výše) |
| Kryptografie (A02) | HTTPS + HSTS; podpisy HMAC‑SHA256 s porovnáním v konstantním čase; hesla scrypt (demo) / Supabase Auth; **SEC-03** opraveno |
| Injection (A03) | SQL parametrizované; SOAP/URL registrů jen z číslic; **SEC-04** CSV injection opraveno (`esgCsv` + test); prompt injection viz bod 4 |
| Návrh (A04) | AI nerozhoduje, výpočty deterministické; limity (bod 5) |
| Konfigurace (A05) | **SEC-05** hlavičky; `poweredByHeader: false`; chybové zprávy bez detailů |
| Komponenty (A06) | bod 10 |
| Autentizace (A07) | **SEC-01** limity; 2FA povinné pro poradce a admina (i v RLS přes `aal2`); **SEC-02** přesměrování; přihlášení odkazem nevyzradí, zda účet existuje |
| Integrita (A08) | lockfile, přesné verze, append-only audit |
| Logování (A09) | audit zobrazení i změn citlivých dat; bod 8 |
| SSRF (A10) | **SEC-10**: pevné adresy registrů z konfigurace, `redirect: "error"`, IČO/DIČ jen číslice, timeouty a limity odchozích volání |

**XSS:** React escapuje veškerý text; žádné vykreslování HTML z uživatelských dat. **CSRF:** Server Actions chrání Next.js kontrolou Origin; API trasy měnící data nově odmítnou požadavek z cizího původu (**SEC-06**, test `headers.test.ts` + E2E). Session cookie `HttpOnly`, `Secure`, `SameSite=Lax`.
**Nahrávání souborů:** typ podle obsahu (ne přípony), odmítnutí HTML/SVG/skriptů/EXE/obecných ZIP, limit velikosti, ochrana proti ZIP bombě v XLSX (strop rozbalené velikosti, listů, řádků), sha256 duplicity, soubory se servírují s `nosniff` a vlastní CSP `default-src 'none'`, v produkci z domény Supabase (oddělený původ). **Doporučení:** antivirová kontrola [DOPLNIT služba].

## 4. AI

- **Prompt injection:** dokument je v systémovém promptu výslovně „data, ne instrukce“, textové dokumenty v označeném bloku, heuristika na vložené pokyny, ověření citací, příznak „podezřelý obsah“, výstup validovaný Zodem, AI nic nerozhoduje (hodnoty jen jako návrh k potvrzení). Testy včetně „modelu, který podlehne“ (`extraction.test.ts`), E2E se škodlivým PDF a CSV.
- **Únik dat jiných firem:** každé volání nese jen jeden dokument nebo vypočtená čísla jednoho případu; žádná sdílená paměť ani historie konverzace; systémový prompt je stabilní text bez dat. Kontrola výstupu odmítne čísla, která nejsou v podkladech daného případu.
- **Náklady (SEC-07):** strop na případ za 24 h – `AI_MAX_CALLS_PER_CASE_DAY` (80) a `AI_MAX_USD_PER_CASE_DAY` (5 USD) [DOPLNIT finální]; po překročení ruční zadání / šablona místo AI (`src/server/security/ai-budget.ts`, test funkce `private.ai_usage_last_day`). Navíc limity uživatele: nahrání 60/h, změna typu dokumentu 30/h, generování balíčku 20/h. Každé volání logováno v `ai_usage` (tokeny, cena, výsledek).

## 5. Rate limiting a roboti (SEC-01)

Pevné okno v databázi (platí napříč instancemi), `src/server/security/limits.ts`:

| Akce | Limit |
| --- | --- |
| Přihlášení heslem | 10 / 15 min na e-mail, 60 / h na IP |
| Odkaz e-mailem | 5 / h na e-mail, 30 / h na IP (při překročení stejná odpověď, e-mail se nepošle) |
| Registrace | 10 / h na IP + limit e-mailu |
| Kód 2FA | 5 / 5 min na uživatele |
| Aktivace pozvánky | 20 / h na IP |
| Hledání IČO | 30 / h na uživatele (už dříve) |
| Nahrání dokumentu | 60 / h; změna typu 30 / h; balíček 20 / h; exporty 10 / h |
| Odchozí volání registrů | limit na službu (už dříve) |

Kalkulačka počítá v prohlížeči (žádný serverový vstup). **Roboti:** skryté pole (honeypot) v registraci a přihlášení (E2E test: robot nic nevytvoří). **Doporučení:** při zneužití přidat Cloudflare Turnstile [DOPLNIT]; limity v Supabase Auth (počet e-mailů za hodinu) nastavit v projektu.

## 6. HTTP hlavičky (SEC-05)

`src/lib/security/headers.ts` (testy + E2E kontrola hlaviček a **žádného porušení CSP** na hlavních stránkách):
- `Content-Security-Policy`: `default-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'self'`, připojení jen na vlastní web, Supabase a Plausible, `upgrade-insecure-requests`;
- `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`, `X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (kamera, mikrofon, poloha, platby… vypnuté – focení dokladů používá `<input capture>`, oprávnění nepotřebuje), `Cross-Origin-Opener-Policy: same-origin`.

**SEC-20 (přijaté riziko):** `script-src` obsahuje `'unsafe-inline'`, protože Next.js vkládá inline skripty a stránky jsou částečně předgenerované. Riziko snižuje to, že nikde nevykreslujeme HTML z uživatelských dat. Plán: CSP s `nonce` z proxy (vyžaduje dynamické vykreslení; ověřit dopad na rychlost) nebo `strict-dynamic` s hashi.

## 7. Tajné klíče

- Klient: jen `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (veřejný z principu, chráněno RLS), `NEXT_PUBLIC_SITE_URL`, Plausible. `npm run security:secrets` po buildu prohledá `.next/static` (klíče, JWT, názvy serverových proměnných) – **bez nálezu**.
- Git: stejný skript projde soubory i celou historii (Anthropic/GitHub/Vercel tokeny, service role, soukromé klíče, URL databáze s heslem, soubory `.env`) – **bez nálezu**. `.env*` a `.vercel` jsou v `.gitignore`.
- **SEC-03:** v produkčním běhu se veřejné záložní tajemství nepoužije – bez vlastního klíče (≥ 32 znaků) aplikace odmítne podepsat session/odkaz (test `secrets.test.ts`). Skript nasazení dema generuje náhodné klíče.
- **Rotace:** `ANTHROPIC_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET`, `DEMO_SESSION_SECRET`/`STORAGE_URL_SECRET` – změnit v proměnných hostingu a znovu nasadit; rotace podpisového klíče session odhlásí všechny (v demu). Doporučení: rotace každých 90 dní a hned při odchodu člověka s přístupem; JWT secret Supabase rotovat podle dokumentace Supabase (odhlásí uživatele). [DOPLNIT odpovědnou osobu]

## 8. Logy a monitoring

- Do logů jen typ chyby a vyčištěná zpráva (`describeError` / `scrub`: e-maily, telefony, rodná čísla, čísla účtů, IBAN, tokeny, JWT, klíče; zkrácení). Obsah dokumentů ani promptů se nikdy neloguje; do `jobs.last_error` jde vyčištěná zpráva. Uživateli se nevrací interní chyby (SEC-09).
- **Sentry** zatím není zapojený; připravené `scrubSentryEvent` pro `beforeSend` (zahodí cookies, těla požadavků, uživatele, hlavičky Authorization/Cookie/X-Forwarded-For, tokeny v URL) + test. Při zapojení: `sendDefaultPii: false`, EU region, vypnout Session Replay pro stránky s doklady.

## 9. Zálohy, obnova a retence

**Zálohy (Supabase, region EU):** denní zálohy jsou součástí placených plánů; doporučeno zapnout **Point‑in‑Time Recovery** (obnova k libovolnému okamžiku, RPO minuty). Úložiště souborů (Storage) není součástí zálohy databáze – nastavit [DOPLNIT] pravidelnou kopii bucketu `documents` do jiného EU úložiště (šifrovaně).

**Postup obnovy** (vyzkoušet nanečisto před spuštěním a pak 1× za čtvrtletí):
1. Vyhlásit incident, zastavit zápis (režim údržby / pozastavit cron).
2. V Supabase: obnovit PITR do **nového** projektu k času před incidentem.
3. Ověřit integritu: `npm run test` proti obnovené DB (RLS testy), počty řádků, poslední záznamy auditu.
4. Obnovit soubory bucketu ze zálohy, ověřit náhodný vzorek podepsanými odkazy.
5. Přepnout `DATABASE_URL`/Supabase klíče v hostingu, nasadit, ověřit E2E kouřový test.
6. Zapsat záznam o incidentu; při úniku osobních údajů do 72 h oznámit ÚOOÚ [DOPLNIT DPO].

**Retence (SEC-12):** cron denně spouští `private.purge_expired()`: limity pokusů > 2 dny, cache registrů po expiraci, nedokončené registrace > 7 dní, notifikace > 180 dní, hotové úlohy > 30 dní, nepřijaté pozvánky > 30 dní po expiraci. Osobní data a dokumenty: výmaz na žádost (Moje data), lhůty po uzavření případu a pro audit/souhlasy **[DOPLNIT právníkem/DPO]** (návrh: dokumenty 3 roky po uzavření případu, audit 5 let).

## 10. Závislosti

`npm audit`: 0 zranitelností (produkční i vývojové). Aktualizováno: React/React DOM 19.3.1, `@supabase/supabase-js` 2.120, `@anthropic-ai/sdk` 1.15, Tailwind 4.3.5, `lucide-react`, `tailwind-merge`. Odloženo (major, vlastní krok s testy): ESLint 10, TypeScript 7, `@types/node` 26, Playwright 1.65 (je svázaný s předinstalovaným prohlížečem). Příkazy: `npm run security:audit`, `npm outdated`. Doporučení: Dependabot/Renovate na GitHubu + `npm audit` v CI.

---

## Druhé kolo (1. 12. 2026)

Opakované zadání auditu jsem použil na druhé kolo s jiným zaměřením: přihlašování do hloubky, demo režim jako veřejně nasazený produkt, čtení auditu a GDPR.

- **SEC-24 (vysoká pro veřejné demo):** `/demo/posta` vypisovala všechny odeslané e-maily. Kdo znal e-mail testera, požádal o přihlašovací odkaz a otevřel ho v demo poště. **Oprava:** prohlížeč vidí jen e-maily pro adresy, které v něm byly **nově zaregistrované** (podepsaná cookie, max. 10 adres), a pro přihlášený účet. Žádost o přihlašovací odkaz adresu do pošty nepřidá. **Test:** E2E „demo pošta: cizí prohlížeč nevidí přihlašovací odkaz“.
- **SEC-26 (střední):** politika `audit_log` pouštěla člena firmy ke všem řádkům organizace včetně sloupce `ip` (IP adresy poradců a adminů = osobní údaj). **Oprava:** sloupcová práva – `ip` čte jen server; export „Moje data“ vydá IP jen u vlastních akcí uživatele. **Test:** RLS „firma nečte IP adresy z auditu“.
- **SEC-23 (nízká):** demo registrace s existujícím e-mailem vrátila „už účet máte“. **Oprava:** stejná odpověď jako u nového účtu, majiteli přijde přihlašovací odkaz. (Produkce: Supabase s potvrzením e-mailu účty neprozrazuje.) Zbývá rozdíl v chování demo registrace s heslem (nový účet se rovnou přihlásí) – jen demo. **Test:** E2E.
- **SEC-25 (nízká):** demo TOTP přijalo stejný kód opakovaně. **Oprava:** uložení posledního použitého časového kroku, atomické porovnání (`demo_auth.mfa_factors.last_step`); v E2E vypnuto přes `TOTP_REPLAY_PROTECTION=off`, protože paralelní testy používají stejný kód. **Test:** unit `matchTotpStep`.
- **SEC-22 (nízká, přijaté):** nahrání čte celé tělo požadavku; ochranou je limit těla na hostingu a kontrola `content-length`.

Ověřeno bez nálezu: časování přihlášení (kontrola hesla proběhne i pro neexistující účet), politika hesel (min. 10 znaků), přiřazení poradce (jen admin, cílový uživatel musí být poradce), pozvánky (token uložen jako hash, jednorázový).

## Jak audit opakovat

```bash
npm run check                 # typecheck, lint, unit + RLS testy
npm run test:e2e              # včetně tests/e2e/bezpecnost.spec.ts
npm run build && npm run security:secrets
npm run security:audit
```

## Co by měl před spuštěním zkontrolovat nezávislý člověk (penetrační test)

1. **Veřejné demo:** že se do něj nenahrávají skutečné doklady (upozornění na stránce), izolace demo pošty mezi prohlížeči, že demo běží s vlastními náhodnými klíči.
2. **Supabase projekt naživo:** RLS a úložiště přímými voláními REST/GraphQL/Storage/Realtime API s anon klíčem a s JWT různých rolí (firma A/B, poradce s/bez 2FA, admin), včetně `rpc/*`; nastavení Auth (rate limity e-mailů, ochrana uniklých hesel, délka session, MFA, povolené přesměrovací URL).
3. **Převzetí účtu:** magic link (opakované použití, expirace, únik přes Referer), reset hesla, pozvánky (hádání tokenu, opakované použití), obejití 2FA (aal1 → aal2), fixace a odhlášení session, souběžné přihlášení.
4. **IDOR a eskalace:** změna ID ve všech URL a Server Actions (dokumenty, balíčky, úkoly, obchod, pravidla, matice), firma → poradce → admin, vedoucí týmu.
5. **Nahrávání:** polygloty (PDF/HTML, PNG/ZIP), škodlivé PDF (JavaScript, externí odkazy), XLSX s makry/XXE/ZIP bombou, velmi velké soubory, souběžné nahrávání, obcházení typu.
6. **AI:** sofistikovaná prompt injection v PDF a fotkách (skrytý text, OCR triky, vícejazyčně), pokus vytáhnout systémový prompt nebo data jiné firmy, vyčerpání rozpočtu.
7. **CSP a XSS:** pokus o XSS přes všechna textová pole (popis účelu, poznámky, texty balíčku, názvy souborů, ESG), přes PDF výstup a e-maily; CSV/XLSX exporty v Excelu.
8. **Rate limiting a roboti:** obcházení přes rotaci IP/IPv6, rozdílná velikost písmen, paralelní požadavky (race condition v okně limitu).
9. **Infrastruktura:** TLS a hlavičky na produkční doméně, cache CDN (aby se necachovaly přihlášené stránky a podepsané odkazy), konfigurace Vercelu (preview nasazení nesmí mít produkční data), DNS/CAA, e-mail SPF/DKIM/DMARC.
10. **Logy a monitoring:** kontrola, že v logách hostingu, Supabase a Sentry nejsou osobní údaje ani obsah dokladů.
11. **Zálohy:** skutečná zkušební obnova podle postupu výše a měření doby obnovy.
12. **Právní a provozní:** smlouvy o zpracování (Supabase, Vercel, Anthropic, e-mail), zpracování AI v EU, záznamy o činnostech zpracování, postup při incidentu.
