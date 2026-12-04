# Registry: profil firmy podle IČO

Kód: `src/server/registries/` (každá služba samostatný modul + test), orchestrace `profile.ts`, UI `src/app/firma/pruvodce/ico/`.

## Kalkulačka (veřejná, bez přihlášení)
Tlačítko „Načíst údaje z ARES“ → `GET /api/ares/[ico]` → `lookupPublicCompany()` (stejný klient a cache jako průvodce). Vrací jen název, právní formu, OSVČ ano/ne, datum vzniku, zánik a obec. Limit 20 vyhledání/h na IP. ISIR, DPH ani statutáři se veřejně nevolají.

## Jak to funguje
1. IČO: maska (jen číslice, vložení „CZ 270 82 440“ se vyčistí) a kontrolní součet modulo 11 ještě před dotazem (`src/lib/ico.ts`).
2. ARES (základní údaje) → pak **souběžně**: veřejný rejstřík přes ARES (statutáři), ISIR, registr DPH. Sbírka listin = jen odkaz.
3. Každá kontrola vrací `ok | not_found | unavailable | not_applicable`. Výpadek nikdy nezastaví tok; při výpadku ARES uživatel vyplní údaje ručně.
4. Cache v DB (`private.registry_cache`): výsledky 24 h, výpadky 5 min. Rate limiting (`private.rate_limit_hit`): uživatel 30 vyhledání/h, odchozí dotazy na službu za hodinu (DPH 1 500/h, max. 2 souběžně). Timeouty: ARES 4 s, DPH 5 s, ISIR 6 s.
5. Uživatel může opravit název, sídlo a DIČ – oprava se uloží do `companies.profile_overrides`, původní data z registru zůstanou v `registry_data`. U opraveného údaje je SourceBadge „Zadali jste“.
6. Firma potvrdí oprávnění jednat. Údaje z registru server načte znovu (z cache), klientovi nevěří.
7. OSVČ: místo sbírky listin otázka na daňový režim → seznam podkladů přes daňová přiznání (u paušální daně výpisy a přehled příjmů).
8. Krok 2: účel + krátký popis + částka. Deterministická pravidla (`src/lib/scoring/consumer-purpose.ts`) označí možný spotřebitelský účel → `cases.consumer_purpose_flag`, stav `k_posouzeni`, firma nepokračuje automaticky.

## ARES – ověřeno živě 4. 12. 2026
Z vývojového prostředí (povolený host `ares.gov.cz`) jsme zavolali skutečný ARES a odpovědi prohnali naším klientem:
- `GET /ekonomicke-subjekty/{ico}` – pole `ico`, `obchodniJmeno`, `pravniForma` (kód), `sidlo.nazevObce` / `textovaAdresa`, `datumVzniku`, `datumZaniku`, `dic`, `czNace`, `seznamRegistraci.stavZdrojeVr` (`AKTIVNI` / `NEEXISTUJICI` / `HISTORICKY`) odpovídají parseru. ✅
- Neexistující IČO → **HTTP 404** s tělem `{"kod":"NENALEZENO",…}` → `not_found`. ✅
- `GET /ekonomicke-subjekty-vr/{ico}` – `zaznamy[].statutarniOrgany[].clenoveOrganu[]`; **funkce člena je v `clenstvi.funkce.nazev`** (ne `funkce.nazev`) – opraveno, starý tvar dál podporujeme. ✅
- Název může obsahovat vícenásobné mezery – normalizujeme. ✅
- Některé subjekty nemají `datumVzniku` (např. organizační složky státu) – kalkulačka pak rok nedoplní.
- Doplněny kódy právních forem 325, 331, 801.
- Node `fetch` za proxy vývojového prostředí potřebuje `NODE_USE_ENV_PROXY=1`; na Vercelu ne.
- Ukázková IČO v demu jsou nově taková, která v ARES **neexistují** (45274649 a 12345679 patřila skutečným firmám → 45271003, 12345687).
- `DEMO_LIVE_ARES=true`: demo pro IČO mimo ukázkové firmy volá skutečný ARES (ISIR a DPH zůstávají smyšlené).

Zbývá [OVĚŘIT]: podmínky užití a limity ARES; kód právní formy OSVČ (101) na živém subjektu fyzické osoby.

## Ověření rozhraní – stav k 30. 11. 2026
Oficiální dokumentace (ares.gov.cz, mf.gov.cz, mfcr.cz, justice.cz) **nebyla z vývojového prostředí dostupná** (síťová politika). Formáty jsem ověřil:
- vyhledáním (existence služeb, limity MFČR citované třetími stranami),
- čtením zdrojového kódu open-source klientů, kteří služby volají (`@czagents/ares`, `@czagents/isir` – „live-verified 2026-04“, `@czagents/adis`).

**Živé volání služeb nebylo provedeno.** Testy ověřují mapování na odpovědích sestavených podle těchto formátů. Demo používá falešné služby ve stejných formátech.

| Služba | Co je ověřené (z kódu klientů) | [OVĚŘIT] |
|---|---|---|
| **ARES** `GET /ekonomicke-subjekty/{ico}`, `GET /ekonomicke-subjekty-vr/{ico}` | camelCase pole `ico`, `obchodniJmeno`, `sidlo.textovaAdresa`, `pravniForma` (kód), `datumVzniku`, `dic`, `czNace[]`; VR: `zaznamy[].stavSubjektu`, `statutarniOrgany[].nazevOrganu/clenoveOrganu[].fyzickaOsoba/funkce.nazev/datumVymazu`; 404 = nenalezeno | podmínky užití a limity ARES; hodnoty `seznamRegistraci.stavZdrojeVr`; číselník právních forem (máme jen nejčastější kódy v `legal-forms.ts`) |
| **ISIR** SOAP `ISIR_CUZK_WS`, operace `getIsirWsCuzkData` | endpoint `https://isir.justice.cz:8443/isir_cuzk_ws/IsirWsCuzkService`, namespace `http://isirws.cca.cz/types/`, prvky `ic`, `maxPocetVysledku`, `filtrAktualniRizeni=T`; odpověď `data[]`, `stav.kodChyby` (WS2 = prázdný výsledek) | podmínky užití a limity; význam hodnot `druhStavKonkursu` |
| **Registr DPH** SOAP MFČR `rozhraniCRPDPH`, operace `getStatusNespolehlivyPlatce` | endpoint `https://adisrws.mfcr.cz/adistc/axis2/services/rozhraniCRPDPH.rozhraniCRPDPHSOAP`, namespace `http://adis.mfcr.cz/rozhraniCRPDPH/`, odpověď `status@statusCode` (0 = OK), `statusPlatceDPH@nespolehlivyPlatce` ANO/NE/NENALEZEN, `@datumZverejneniNespolehlivosti`; limit 100 DIČ/dotaz | **DIČ s předponou CZ, nebo bez?** (posíláme bez, jeden klient posílá s ní); limity 2 000/h, 10 000/24 h, max. 4 paralelně, odstávka ne 3–4 h (z citací) |
| **Sbírka listin** (or.justice.cz) | veřejné API pro stažení listin není – nabízíme odkaz a nahrání | formát odkazu `rejstrik-$firma?ico=`; podmínky portálu |

Při napojení na produkci: jednou ručně zavolat každou službu, porovnat odpověď s testovými daty v `*.test.ts` a odstranit značky [OVĚŘIT].
