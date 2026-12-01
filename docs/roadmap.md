# Roadmapa

> ⚠️ `CLAUDE.md` fáze 2–11 nedefinuje. Níže je **můj návrh** rozdělení; [DOPLNIT – potvrdit nebo upravit pořadí a obsah fází].
> Každá fáze končí splněním **Definition of Done** z `CLAUDE.md` a aktualizací `/docs/CHANGELOG.md`.

## Fáze 1 – Zadání a architektura ✅
- [x] `CLAUDE.md`
- [x] `docs/PRD.md`, `user-flows.md`, `sitemap.md`, `data-model.md`, `architecture.md`, `roadmap.md`
- [x] `docs/design-system.md`

## Fáze 2 – Základ projektu
- [x] Next.js (App Router, TypeScript strict), ESLint, Prettier
- [x] Tailwind + shadcn/ui (styl, Radix) + lucide-react, design tokeny podle `design-system.md`
- [x] Komponenty design systému + stránka `/design` (jen dev)
- [ ] Supabase projekt (EU) + lokální Supabase CLI, `lib/supabase/{server,browser,admin}`
- [x] Zod validace env proměnných (`lib/env.ts`, kontrola při startu)
- [x] Vitest, Playwright, axe – první testy (formáty, IČO, kontrast, axe na `/design`)
- [x] CI (typecheck, lint, testy, E2E, build, Lighthouse) a nasazení náhled → staging → produkce (fáze 12; čeká na tajné klíče)
- [ ] Sentry + Plausible (kód hotový ve fázi 12, chybí DSN a doména) [DOPLNIT]
- [x] Společné komponenty: EmptyState, Alert, skeletony, „Co to znamená?“, české formátování čísel a dat
- [x] `docs/CHANGELOG.md`

## Fáze 3 – Účty, role, souhlasy a RLS základ
- [x] Migrace: `organizations`, `profiles`, `memberships`, `consent_versions`, `consents`, `audit_log` (+ `companies`, `cases`, `case_status_history`, `invitations`, `data_requests`)
- [x] Pomocné RLS funkce (`private.*`) + testy RLS (Vitest + PGlite místo pgTAP)
- [x] Registrace / přihlášení magic linkem i heslem, proxy, ochrana `/firma`, `/poradce`, `/admin`; 2FA a pozvánky pro poradce a adminy
- [x] Verzované souhlasy při registraci, přehled a odvolání souhlasů, export dat a žádost o výmaz
- [x] Audit log – zápisová funkce a triggery
- [ ] Napojení na skutečný Supabase projekt [DOPLNIT klíče]

## Fáze 4 – Veřejný web a kalkulačka
- [x] Úvodní stránka, „Jak to funguje“
- [x] Kalkulačka úvěru (deterministická, unit testy, rozpětí, upozornění „není příslib“) – parametry [DOPLNIT s garantem]
- [x] Detekce spotřebitelského účelu v kalkulačce
- [x] SEO stránky (5 průvodců), `sitemap.xml`, metadata, strukturovaná data, OG obrázky
- [ ] Slovník pojmů, další landingy (`/uver-pro-sro`, typy úvěrů)
- [x] Právní stránky jako šablony (texty [DOPLNIT právníkem])
- [~] Přenos vstupů z kalkulačky do registrace (uloženo v sessionStorage, předvyplnění až s registrací)
- [x] Výkonnostní rozpočet LCP/INP/CLS ověřen (Lighthouse mobil ≥ 95 ve všech kategoriích)

## Fáze 5 – Firma a registry (IČO)
- [x] Migrace: `companies`, `cases`, `case_status_history` + RLS + testy (fáze 3)
- [x] Validace IČO, načtení z ARES, kontrola ISIR a registru DPH (s cache, limity a timeouty) – formáty [OVĚŘIT] proti živým službám
- [x] Ruční vyplnění při výpadku registru
- [~] Potvrzení oprávnění jednat za firmu – zatím čestné prohlášení [DOPLNIT ověření, např. bankovní identita]
- [x] Krok „Účel a požadavek“ + příznak „Možný spotřebitelský účel“
- [x] Stavový automat `transition_case_status()` + testy (fáze 3)

## Fáze 6 – Dokumenty a checklist
- [x] Migrace: `documents`, `checklist_items`, `jobs`, `ai_usage` + RLS + privátní bucket + testy
- [x] Generování checklistu podle právní formy, daňového režimu a typu úvěru [DOPLNIT s garantem]
- [~] Nahrávání (mobil, fotky, víc souborů, průběh, opakování) – přes server; podepsané upload URL pro velké soubory [DOPLNIT]
- [x] Ověření typu podle obsahu, velikosti, sha256, duplicit
- [x] Náhled přes krátkodobé podepsané URL + audit
- [x] Worker fronty úloh (`after()` + `/api/cron/zpracuj-ulohy`)

## Fáze 7 – AI vytěžení a kontrola hodnot
- [x] Migrace: `extracted_values` + `confirmed_values` + RLS + testy
- [x] Klasifikace dokumentů a vytěžení (Claude, jen server, Zod validace) – se skutečným API zatím neověřeno [OVĚŘIT]
- [x] Ochrana proti prompt injection + test s „otráveným“ dokumentem
- [x] Obrazovka „Kontrola hodnot“ se zdrojem a opravou
- [ ] Řešení rozporů mezi dokumenty
- [~] Měření přesnosti: fiktivní vzorky + `npm run eval:extraction` připraveno, spustit s klíčem; skutečné anonymizované vzorky [DOPLNIT]

## Fáze 8 – Výpočet připravenosti a výsledek
- [x] Migrace: `analyses`, `bank_rules` + RLS + testy
- [x] Deterministický výpočet (`lib/analysis`), verzovaný (pravidla + engine), unit testy na 5 fiktivních firmách
- [x] Odhad rozpětí a doporučené typy financování podle pravidel [DOPLNIT s garantem]; matice konkrétních bank zatím ne
- [x] Obrazovka „Výsledek“ – skóre, faktory, co chybí/zlepšit, upozornění „není příslib“
- [x] AI vysvětlující text s kontrolou, že nevymýšlí čísla (se skutečným API neověřeno [OVĚŘIT])
- [x] Admin: správa `bank_rules` (koncept → publikace, náhled dopadu) – zatím JSON editor

## Fáze 9 – Balíček, předání a sledování stavu (firma)
- [x] Migrace: `generated_packages`, `notifications`, `package_texts`, `esg_answers` + RLS + testy
- [x] PDF balíček (@react-pdf/renderer), verzování, stažení přes podepsanou URL, ESG dotazník
- [x] „Chci nabídky“ + souhlas se sdílením s poradcem
- [ ] Přiřazení poradce [DOPLNIT pravidla přiřazování]
- [~] Obrazovka „Stav“ s časovou osou a kontaktem (úkoly od poradce ve fázi 10)
- [~] Notifikace v aplikaci + e-maily (demo pošta; produkční služba [DOPLNIT])

## Fáze 10 – Aplikace poradce
- [x] Migrace: `advisor_notes`, `case_tasks`, `deals`, `bank_providers`, týmy + RLS + testy
- [x] Fronta případů s filtry a prioritou (kanban + tabulka)
- [x] Detail případu (vše na jedné obrazovce)
- [~] Požadavek na doplnění s důvodem + e-mail firmě (napojení na checklist zatím ne)
- [x] Přechody stavů: podáno, schváleno, zamítnuto, načerpáno, uzavřeno
- [x] Posouzení případů s příznakem spotřebitelského účelu
- [~] Interní poznámky, historie a audit případu (sdílené poznámky s firmou zatím ne)

## Fáze 11 – Admin, GDPR, zpevnění a spuštění
- [ ] Admin: uživatelé, poradci, přeřazení případů, texty a slovník, verze souhlasů, audit log, fronta úloh
- [ ] GDPR: export dat, žádost o výmaz, anonymizace po lhůtách [DOPLNIT lhůty]
- [x] Bezpečnostní revize (RLS, hlavičky, rate limiting, podepsané URL, závislosti) – `docs/security-review.md`; nezávislý pentest [DOPLNIT]
- [ ] Kompletní E2E pro hlavní cesty firmy a poradce, axe bez chyb
- [ ] Výkon: LCP < 2,5 s, INP < 200 ms, CLS < 0,1 na mobilu
- [ ] Měření trychtýře (Plausible + agregace z DB)
- [ ] Pilot s několika firmami a poradci, sběr zpětné vazby
- [ ] Produkční spuštění
