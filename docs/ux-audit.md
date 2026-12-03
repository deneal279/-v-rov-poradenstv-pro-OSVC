# UX/UI audit – pohled moderního bankovnictví (2026-12-03)

Cíl: majitel firmy z mobilu za 10 minut ví, kolik a jaký úvěr je realistický, a bez tření předá případ poradci.
Měřítko: Revolut Business, Wise, Stripe, Linear – jedna obrazovka = jeden cíl, okamžitá zpětná vazba, žádné „úřednické“ prvky.

Stav: ✅ opraveno v této iteraci · 🔜 návrh k realizaci · 💡 nápad na později

## 1. Nalezené chyby a slabá místa

| # | Obrazovka | Problém | Dopad | Stav |
|---|---|---|---|---|
| 1 | Průvodce (všechny kroky) | Plochý proužkový stepper bez názvů kroků, nevidět „kde jsem a co dál“ | orientace, pocit „nekonečného formuláře“ | ✅ roadmapa |
| 2 | Účel | Výběr účelu jako rozbalovací seznam – na mobilu 2 ťuknutí navíc, možnosti nejsou vidět | tření v kroku s nejvyšším odchodem | ✅ dlaždice |
| 3 | Účel | Částku je nutné psát celou | pomalé na mobilu | ✅ rychlé částky |
| 4 | Celá aplikace (demo) | Demo pruh zabírá na mobilu 3 řádky nad obsahem | posouvá hlavní obsah pod ohyb | ✅ kompaktní |
| 5 | Můj případ | Časová osa ukazovala krok „Výsledek hotový“ jako nesplněný, i když případ byl dál | nedůvěra v aplikaci | ✅ |
| 6 | Můj případ (demo) | Zdvojené upozornění „předáno poradci“ | šum | ✅ |
| 7 | Můj případ | Po předání poradci karta nabízela „Připravit balíček“ | protimluv, zmatek | ✅ |
| 8 | Výsledek | Skóre se objeví „natvrdo“ – chybí moment odměny | méně zapamatovatelné | ✅ naběhnutí čísla |
| 9 | Mobilní hlavička aplikace | Dva řádky (logo + „Můj úvěr / Moje data“) | 112 px chrome nahoře | 🔜 spodní lišta |
| 10 | Dokumenty | Neaktivní přilepené tlačítko vypadá jako chyba; není řečeno proč | nejistota | 🔜 text „Ještě 2 doklady“ v tlačítku |
| 11 | Dokumenty | Nahrávací zóna duplikuje checklist; dva různé prázdné stavy | kognitivní zátěž | 🔜 nahrávat přímo z položky checklistu |
| 12 | Dokumenty | Dlouhý seznam ukázkových dokladů | posouvání | 🔜 sbalit pod „Ukázky“ |
| 13 | Výsledek | Velmi dlouhá stránka, detaily rovnou rozbalené | únava, odchod před CTA | 🔜 sbalitelné sekce, CTA nahoře i dole |
| 14 | Můj případ | Karta poradce bez rychlého kontaktu | firma neví, jak se spojit | 🔜 „Zavolat“ / „Domluvit schůzku“ |

## 2. Co je nové (realizováno)

- **Roadmapa průvodce** (`src/components/app/wizard-roadmap.tsx`): tečky spojené čárou. Mobil – vodorovně nahoře; desktop – svisle v levém sloupci (sticky) s názvem a vysvětlením kroku. Při přechodu na další krok čára animovaně „projede“ z předchozího kroku a tečky se postupně rozsvítí; aktuální krok jemně pulzuje. Hotové kroky jsou odkazy zpět. Respektuje `prefers-reduced-motion`, čtečka slyší „Krok X z Y“ a `aria-current="step"`.
- **Dlaždice účelu** s ikonami a příkladem + **rychlé částky** (200 000 / 500 000 / 1 000 000 / 3 000 000 Kč), které jen předvyplní pole.
- **Naběhnutí skóre** – číslo naběhne souběžně s kruhem; server i čtečka vidí rovnou konečnou hodnotu.
- Kompaktní demo pruh, opravy časové osy a karty balíčku na stránce případu.

## 3. Návrhy k realizaci (priorita)

1. **Spodní navigační lišta na mobilu** (Můj úvěr · Dokumenty · Poradce · Já) jako v bankovních aplikacích; horní hlišťka jen s logem. V průvodci lištu skrýt, aby nekolidovala s přilepeným tlačítkem.
2. **Chytré hlavní tlačítko v Dokumentech**: místo neaktivního „Pokračovat“ text „Ještě 2 doklady“ a po ťuknutí scroll na první chybějící.
3. **Checklist = nahrávání**: každá položka má vlastní „Nahrát“ a stav (čeká / čteme / hotovo s počtem čísel). Jeden prázdný stav.
4. **Výsledek jako „karta odpovědi“**: nahoře skóre + odhad + jedno CTA, pod tím sbalitelné „Proč to tak vyšlo“, „Co zlepšit“ (s odhadem, o kolik bodů pomůže), „Detail čísel“.
5. **Poradce jako člověk**: fotka/iniciály, „Odpovídá obvykle do 4 hodin“, tlačítka Zavolat / Napsat / Domluvit schůzku (kalendář) [DOPLNIT: kanál a SLA od partnera].
6. **Simulátor „co kdyby“** na výsledku: posuvník částky a splatnosti, deterministický přepočet splátky a skóre (jen orientačně, s upozorněním, že nejde o příslib).
7. **Pokračování na jiném zařízení**: QR/odkaz „Dokončit na mobilu“ pro focení dokladů telefonem.
8. **Mikrozpětná vazba**: haptika (`navigator.vibrate`) a toast po úspěšném vytěžení dokladu, konfeta jen jednou při předání poradci (respektovat reduced-motion).

## 4. „Rozumné aplikace“ – nápady do budoucna 💡

- **Připomínky termínů**: DPPO/přiznání, splatnost dokladů pro banku (e-mail/push), bez open bankingu.
- **Zdravotní karta firmy**: tři ukazatele (marže, zadlužení, rezerva v měsících) se srovnáním s oborem [DOPLNIT zdroj benchmarků].
- **Sdílení s účetní**: pozvánka pro účetní, která nahraje doklady za firmu (role s omezeným přístupem, RLS).
- **Odhad dotací/záruk** (NRB) jako doplněk k úvěru – jen informačně, poradce rozhodne.

## 5. Druhé kolo – celková revize (2026-12-03)

Automatický audit všech 24 obrazovek na šířkách 360–1440 px (přetékání, ořez, vodorovné posouvání) + ruční revize.

| # | Obrazovka | Problém | Stav |
|---|---|---|---|
| 15 | Úvod | Náhled výsledku širší než telefon 320–360 px, text „Dobře připraveno“ přetékal přes kroužek | ✅ |
| 16 | Poradce, admin | Stránka se dala posouvat do strany (popisky pro čtečky mimo tabulku) | ✅ |
| 17 | Admin (tablet) | Navigace se nevešla do hlavičky | ✅ |
| 18 | Aplikace (mobil) | Hlavička na dva řádky, bez zvýraznění aktuální sekce | ✅ |
| 19 | Dokumenty | Šedé neaktivní tlačítko, tři výzvy k nahrání najednou | ✅ |
| 20 | Můj případ | Hotové kroky nevypadaly hotově, poradce bez rychlého kontaktu | ✅ (#14) |
| 21 | Poradce (mobil) | Šest řádků filtrů | ✅ |
| 22 | Kalkulačka | Účel jako rozbalovací seznam (na rozdíl od průvodce) | ✅ dlaždice |
| 23 | Kalkulačka | Chyběly údaje, které banka řeší (odpisy, historie, paušál, vlastní zdroje, zajištění, trend) | ✅ nepovinné zpřesnění |
| 24 | Kalkulačka | Odhad bez možnosti „co kdyby“ – uživatel neví, jakou splátku unese | ✅ simulátor |
| 25 | Web | Chyběl přehled, kdo firmám půjčuje a za kolik | ✅ `/banky` |
