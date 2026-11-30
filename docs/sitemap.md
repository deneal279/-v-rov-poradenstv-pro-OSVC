# Mapa webu

> Stav k 30. 11. 2026: hotové stránky viz `docs/verejny-web.md`.
> URL česky, bez diakritiky, malými písmeny, slova oddělená pomlčkou. Veřejné stránky jsou indexovatelné (SSG/ISR), aplikace je `noindex` a za přihlášením.

## 1. Veřejné stránky (SEO, statické generování)

| URL | Účel | Hlavní akce |
|---|---|---|
| `/` | Úvodní stránka: co to je, pro koho, jak to funguje, důvěra | Spočítat úvěr |
| `/kalkulacka-uveru` | Orientační kalkulačka bez registrace | Zjistit přesně – zdarma |
| `/jak-to-funguje` | Postup krok za krokem, role poradce, co je zdarma | Začít |
| `/uver-pro-osvc` | Landing: úvěr pro živnostníky | Spočítat úvěr |
| `/uver-pro-sro` | Landing: úvěr pro s.r.o. | Spočítat úvěr |
| `/provozni-uver` | Typ úvěru: provozní | Spočítat úvěr |
| `/investicni-uver` | Typ úvěru: investiční | Spočítat úvěr |
| `/kontokorent-pro-firmy` | Typ úvěru: kontokorent | Spočítat úvěr |
| `/uver-se-zarukou` | Úvěry se zárukou (např. NRB) [DOPLNIT – ověřit aktuální programy] | Spočítat úvěr |
| `/podklady-k-uveru-pro-sro` | Co připravit pro banku – s.r.o. (checklist ke stažení) | Připravit podklady |
| `/podklady-k-uveru-pro-osvc` | Co připravit pro banku – OSVČ (vč. paušálního režimu) | Připravit podklady |
| `/jak-banka-hodnoti-firmu` | Vysvětlení hodnocení (ukazatele, historie, zajištění) | Zjistit svou připravenost |
| `/proc-banka-zamitla-uver` | Časté důvody zamítnutí a co s tím | Zjistit svou připravenost |
| `/slovnik` | Slovník pojmů (přehled) | – |
| `/slovnik/[pojem]` | Jednotlivé pojmy, např. `/slovnik/dscr`, `/slovnik/ebitda`, `/slovnik/zajisteni-uveru`, `/slovnik/kontokorent` | Spočítat úvěr |
| `/clanky` | Rozcestník článků | – |
| `/clanky/[slug]` | Článek | kontextová |
| `/pro-poradce` | Informace pro poradce / spolupráce [DOPLNIT – chceme?] | Kontaktovat |
| `/kdo-jsme` | Kdo za službou stojí, vázaný zástupce, finanční skupina, jak vyděláváme (✅ šablona) | – |
| `/kontakt` | Kontakt | Napsat nám |
| `/bezpecnost-dat` | Jak chráníme data (EU, šifrování, RLS lidsky) | – |
| `/ochrana-osobnich-udaju` | Informace o zpracování osobních údajů [DOPLNIT – právní text] | – |
| `/podminky-pouziti` | Podmínky užití [DOPLNIT – právní text] | – |
| `/informace-o-zprostredkovateli` | Povinné informace o vázaném zástupci [DOPLNIT – právní text] | – |
| `/prohlaseni-o-pristupnosti` | Prohlášení o přístupnosti | – |
| `/sitemap.xml`, `/robots.txt` | Technické | – |

## 2. Přihlášení

| URL | Účel |
|---|---|
| `/registrace` | Registrace e-mailem + souhlas |
| `/prihlaseni` | Přihlášení (magic link) |
| `/overeni` | „Zkontrolujte e-mail“ + znovu odeslat |
| `/auth/callback` | Technický návrat z odkazu (route handler) |
| `/odhlaseni` | Odhlášení |

## 3. Aplikace firmy (`/firma`, role: firma)

| URL | Účel | Hlavní akce |
|---|---|---|
| `/firma` | Přehled: aktuální případ, stav, další krok | Pokračovat |
| `/firma/pruvodce/ico` | Krok 1/5 – IČO a data z registrů | Potvrdit a pokračovat |
| `/firma/pruvodce/ucel` | Krok 2/5 – účel a požadovaná částka | Pokračovat k podkladům |
| `/firma/pruvodce/dokumenty` | Krok 3/5 – checklist a nahrávání | Nahrát dokument |
| `/firma/pruvodce/hodnoty` | Kontrola vytěžených hodnot | Spočítat výsledek |
| `/firma/vysledek` | Krok 4/5 – skóre, rozpětí, doporučení | Připravit balíček |
| `/firma/balicek` | Krok 5/5 – balíček podkladů | Chci nabídky |
| `/firma/nabidky` | Souhlas se sdílením a předání poradci | Předat poradci |
| `/firma/stav` | Časová osa stavu případu, úkoly od poradce | dle stavu |
| `/firma/dokumenty` | Všechny nahrané dokumenty | Nahrát |
| `/firma/zpravy` | Notifikace a zprávy od poradce | – |
| `/firma/nastaveni` | Profil, členové firmy, notifikace | Uložit |
| `/firma/nastaveni/souhlasy` | Přehled a odvolání souhlasů | Odvolat / udělit |
| `/firma/nastaveni/moje-data` | Export dat a žádost o výmaz | Stáhnout / Požádat o výmaz |

## 4. Aplikace poradce (`/poradce`, role: poradce)

| URL | Účel | Hlavní akce |
|---|---|---|
| `/poradce` | Přehled: co čeká na mě, statistiky | Otevřít další případ |
| `/poradce/pripady` | Fronta přiřazených případů s filtry | Otevřít případ |
| `/poradce/pripady/[id]` | Detail: firma, skóre, hodnoty se zdroji, checklist | Připraveno k podání |
| `/poradce/pripady/[id]/dokumenty` | Dokumenty případu (náhled přes podepsané URL) | Potvrdit / vyžádat |
| `/poradce/pripady/[id]/doplneni` | Požadavek na doplnění | Odeslat firmě |
| `/poradce/pripady/[id]/podani` | Záznam podání, rozhodnutí, načerpání | Uložit |
| `/poradce/pripady/[id]/poznamky` | Interní a sdílené poznámky | Přidat poznámku |
| `/poradce/pripady/[id]/historie` | Historie stavů a auditní stopa případu | – |
| `/poradce/banky` | Matice bank (jen čtení) | – |
| `/poradce/nastaveni` | Profil, notifikace | Uložit |

## 5. Administrace (`/admin`, role: admin)

| URL | Účel |
|---|---|
| `/admin` | Přehled provozu (trychtýř, fronty úloh, chyby) |
| `/admin/banky` | Matice bank – seznam pravidel a verzí |
| `/admin/banky/[id]` | Úprava pravidla (koncept → publikovat) |
| `/admin/uzivatele` | Uživatelé, role, organizace |
| `/admin/poradci` | Poradci a přiřazování případů |
| `/admin/pripady` | Všechny případy (přeřazení poradce) |
| `/admin/texty` | Texty UI, tooltipy „Co to znamená?“, slovník |
| `/admin/souhlasy` | Verze textů souhlasů (publikace nové verze) |
| `/admin/gdpr` | Žádosti o export a výmaz |
| `/admin/audit` | Audit log s filtry |
| `/admin/ulohy` | Fronta úloh na pozadí (stav, opakování) |

## 6. Technické endpointy (route handlers, ne stránky)

| URL | Účel |
|---|---|
| `/api/cron/zpracuj-ulohy` | Worker fronty úloh (Vercel Cron, chráněno `CRON_SECRET`) |
| `/api/health` | Health check |
