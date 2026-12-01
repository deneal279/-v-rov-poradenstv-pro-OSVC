# Kontrolní seznam před spuštěním

Každou položku odškrtne konkrétní člověk s datem. Bez všech položek se produkce nespouští.

## Právo a smlouvy
- [ ] **Právní texty schválené právníkem**: zásady ochrany osobních údajů, podmínky použití, cookies, texty souhlasů (verze uložené v `consent_texts`), upozornění „odhad, ne nabídka úvěru“. Po schválení odstranit `noindex` z právních stránek. — schválil: ____ dne ____
- [ ] **Písemný souhlas Partners** (finanční skupina) se zněním webu, se zmínkami o skupině a s procesem předání případu vázanému zástupci; ověřit registraci vázaného zástupce v registru ČNB. — ____
- [ ] Zpracovatelské smlouvy (DPA): Supabase, Vercel, Anthropic, Sentry, e-mailová služba, analytika; všechna data v EU. — ____
- [ ] Záznamy o činnostech zpracování (GDPR čl. 30), postup pro výmaz a export dat vyzkoušen. — ____
- [ ] Rozhodnutí poradce u „Možný spotřebitelský účel“ ověřeno s compliance. — ____

## Bezpečnost
- [ ] **Bezpečnostní test** (externí penetrační test podle seznamu v `docs/security-review.md`), nálezy vysoké a kritické opravené. — ____
- [ ] RLS testy zelené na produkční databázi (migrace shodné s repozitářem), service role klíč jen na serveru. — ____
- [ ] 2FA zapnuté pro všechny poradce a adminy; demo účty a `DEMO_MODE` v produkci vypnuté (kontrola při startu). — ____
- [ ] Tajné klíče rotované po testování, žádný klíč v gitu (`npm run security:secrets`). — ____

## Provoz
- [ ] **Zálohy**: Supabase Point-in-Time Recovery zapnuté, obnova vyzkoušená na staging projektu (datum a doba obnovy zapsané); zálohy úložiště dokumentů. — ____
- [ ] Sentry DSN nastavené pro staging a produkci, testovací chyba došla; upozornění na chyby a výpadky registrů/AI chodí na `ALERT_EMAIL`. — ____
- [ ] Hlídání dostupnosti `/api/zdravi` (minutový interval, upozornění SMS/e-mail). — ____
- [ ] Denní cron (`/api/cron/zpracuj-ulohy`) běží, `CRON_SECRET` nastavený. — ____
- [ ] Limity AI (`AI_MAX_CALLS_PER_CASE_DAY`, `AI_MAX_USD_PER_CASE_DAY`) a rozpočet u Anthropic nastavené. — ____
- [ ] Lighthouse CI a E2E zelené na `main`, kontrola na skutečném mobilu (iOS Safari, Android Chrome). — ____

## Doména a e-maily
- [ ] **Doména** napojená na Vercel, HTTPS, přesměrování `www` ↔ bez `www`, HSTS. — ____
- [ ] **SPF** záznam pro odesílací službu (`v=spf1 include:… -all`). — ____
- [ ] **DKIM** klíče odesílací služby v DNS, ověřené. — ____
- [ ] **DMARC** (`_dmarc`): začít `p=none` s reporty, po 2–4 týdnech `p=quarantine`. — ____
- [ ] Testovací e-maily (přihlašovací odkaz, notifikace) nekončí ve spamu (Gmail, Seznam, Outlook). — ____

## Vyhledávače
- [ ] **Google Search Console**: doména ověřená přes DNS. — ____
- [ ] **Sitemap odeslána** (`/sitemap.xml`) v Search Console i Bing Webmaster Tools; `robots.txt` kontrola. — ____
- [ ] Canonical a OG obrázky na produkční doméně (`NEXT_PUBLIC_SITE_URL`). — ____
- [ ] Cookieless analytika (Plausible) s produkční doménou, trychtýř v `/admin/trychtyr` ukazuje data. — ____

## Kontakty a podpora
- [ ] **Kontakty**: e-mail a telefon podpory, kontakt na poradce, IČO a sídlo provozovatele, údaje vázaného zástupce na webu. — ____ [DOPLNIT]
- [ ] Postup podpory: kdo odpovídá, do kdy (např. 1 pracovní den), šablony odpovědí, eskalace. — ____
- [ ] Postup při incidentu (únik dat: hlášení ÚOOÚ do 72 h, kontakt, kdo rozhoduje). — ____
- [ ] Kontaktní osoba pro žádosti subjektů údajů (výmaz, export). — ____
