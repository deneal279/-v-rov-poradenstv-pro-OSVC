# Výpočet úvěrové připravenosti (fáze 8)

Z **potvrzených** hodnot (pohled `confirmed_values`) spočítá aplikace skóre 0–100, orientační rozpětí úvěru, doporučený typ financování a seznam „Co zlepšit“. **Výpočet je čistě deterministický** (`src/lib/analysis`), AI jen napíše srozumitelné shrnutí z hotových čísel. Výsledek není příslib úvěru – stránka to říká výrazně.

## Tok

1. `src/server/services/analysis.ts → firmReadiness`: přes RLS načte potvrzené hodnoty, údaje z registru a požadavek; když něco čeká na kontrolu, výsledek nepočítá.
2. `buildAnalysisInput` (čistá funkce): roky (výkaz má přednost před přiznáním), rozvaha, přehled úvěrů, výpisy, nabídka. Každé číslo nese zdroj (dokument, období, strana).
3. `analyze(input, pravidla)`: ukazatele → skóre → kapacita a rozpětí → produkty → „Co zlepšit“.
4. Výsledek se uloží do `analyses` (append-only) i s hashem vstupu a verzí pravidel. Stejné vstupy a pravidla vrátí uložený výsledek, změna podkladů nebo pravidel vytvoří nový. Případ přejde `sber_podkladu → vysledek`.
5. Shrnutí: `ensureExplanation` (viz níže) se dopočítá zvlášť, takže čísla se zobrazí hned.

## Ukazatele (`metrics.ts`)

| Ukazatel | Výpočet |
| --- | --- |
| EBITDA (s.r.o.) | provozní VH + odpisy; náhradně VH před zdaněním + nákladové úroky + odpisy |
| Náhrada EBITDA (OSVČ) | základ daně + odpisy − životní náklady (12 × `osvcLivingCostsMonthly`); bez přiznání (paušální daň) z výpisů: (příjmy − výdaje + splátky) × 12 − životní náklady |
| Ziskovost | EBITDA ÷ tržby |
| Trend tržeb | meziroční změna tržeb (potřeba 2 roky) |
| Zadlužení | vyšší z: úvěry v rozvaze, zůstatek v přehledu úvěrů; „nemám úvěry“ = 0 |
| Dluh ÷ EBITDA | |
| Vlastní kapitál | vlastní kapitál ÷ aktiva |
| DSCR | EBITDA ÷ roční splátky stávajících úvěrů; pro skóre **včetně splátky požadovaného úvěru** (kalkulační sazba, splatnost podle účelu) |
| Likvidita | průměrný zůstatek na účtu ÷ průměrné měsíční výdaje |
| Kolísání příjmů | variační koeficient měsíčních příjmů z výpisů (sezónnost) |
| Délka podnikání | měsíce od vzniku (registr) |
| Úplnost podkladů | podíl klíčových údajů, které máme potvrzené |

## Rozpětí úvěru (`analyze.ts`)

- Nejvyšší rozumná splátka = EBITDA / 12 / cílové DSCR − stávající splátky (horní hranice, kalkulační sazba); konzervativně s přísnějším DSCR a sazbou + přirážka (spodní hranice).
- Splátka → jistina přes anuitu pro každou splatnost (do maxima podle účelu); hlavní číslo je pro splatnost podle účelu.
- Stropy: celkový dluh ≤ N × EBITDA, u provozních účelů % ročních tržeb, u investic % ceny z nabídky, strop aplikace. Zaokrouhlení dolů.
- Bez rozpětí: insolvence, záporná EBITDA, chybějící data, nebo odhad pod minimální částkou.

## Skóre

Kritéria s váhami (součet 100), plnění lineárně mezi hranicí „0 bodů“ a „plné body“ (i obráceně, „čím méně, tím lépe“). Chybějící údaj = kritérium se vynechá a ostatní se přepočítají (kromě úplnosti podkladů). Závažné překážky (insolvence, ztráta, záporný kapitál, podnikání < 1 rok, nespolehlivý plátce DPH) skóre **omezí shora**. Pod 50 % vyhodnocené váhy hlásíme „odhad je zatím hrubý“.

„Co zlepšit“: překážky první, pak kritéria podle možného zisku bodů (váha × chybějící plnění), pak chybějící podklady; každý bod má konkrétní akci z pravidel (šablony s `{maxAmount}`, `{term}`). Když požadovaná částka přesáhne odhad, přibude bod s konkrétní radou.

## Pravidla (`bank_rules`)

Všechny prahy, váhy, splatnosti, stropy, kalkulační sazba, pásma, produkty a zakázané výrazy jsou v JSON konfiguraci (`src/lib/analysis/config.ts`, schéma Zod) uložené ve verzované tabulce `bank_rules`. Admin je upravuje na `/admin/pravidla`: uloží koncept (validace – mimo jiné součet vah 100), uvidí dopad na pět vzorových firem a publikuje. Publikovaná verze se nemění, jen archivuje; uložené výsledky odkazují na verzi, se kterou vznikly. **Všechny výchozí hodnoty jsou [DOPLNIT s garantem].**

Produkty (provozní a investiční úvěr, kontokorent, leasing, faktoring, úvěr se zárukou NRB) mají v pravidlech účely, podmínky „všechny/aspoň jedna“ nad ukazateli, důvod a prioritu – nic není napevno v kódu.

## AI shrnutí

- Claude dostane **jen** naformátovaná vypočtená čísla, pásmo, silné stránky, body „Co zlepšit“ a typy financování (`explanationFacts`) – žádné texty dokumentů.
- Systémový prompt: 5–8 vět, vykání, jen čísla z podkladů beze změny, žádné sliby schválení, výše ani sazby, žádná konkrétní banka.
- Kontrola výstupu (`checkExplanation`): počet vět, **každé číslo musí být v podkladech**, zakázané výrazy (banky, sliby). Jeden opakovaný pokus s popisem chyby, pak deterministická šablona (`templateExplanation`). Bez klíče (demo) vždy šablona. Náklady do `ai_usage` (operace `explain`).

## Testy

- `src/lib/analysis/analysis.test.ts` – finanční matematika, validace pravidel, **pět fiktivních firem** (`fixtures.ts`: zdravá, zadlužená, začínající OSVČ, sezónní, v insolvenci) s očekávanými výsledky, determinismus, řazení „Co zlepšit“, pravidla z konfigurace, sestavení vstupu z potvrzených hodnot.
- `src/lib/analysis/explanation.test.ts` – šablona projde kontrolou u všech firem; kontrola odmítne vymyšlené číslo, sazbu, slib, banku, špatný počet vět.
- `supabase/tests/rls.test.ts` – `analyses` a `bank_rules` (cizí nevidí, klient nezapíše, publikovaná pravidla se nemění, firma pravidla nevidí).
- `tests/e2e/vysledek.spec.ts` – výsledková obrazovka (axe), prázdný stav, admin pravidla.

| Vzorová firma | Skóre | Orientační rozpětí | Doporučení |
| --- | --- | --- | --- |
| Zdravá s.r.o. (stroj 1,5 mil.) | 100 | až 1 620 000 Kč / 5 let (strop 90 % ceny) | investiční úvěr, leasing |
| Zadlužená s.r.o. | 24 | bez odhadu (splátky už teď nepokryje) | nejdřív snížit splátky a dluh |
| Začínající OSVČ (8 měsíců) | 55 (strop) | 710 000 – 870 000 Kč / 5 let | leasing, záruka NRB |
| Sezónní firma | 92 | 1 020 000 – 1 310 000 Kč / 3 roky | kontokorent, provozní úvěr, faktoring |
| Firma v insolvenci | 0 | bez odhadu | poradce |

## Otevřené body

- **[DOPLNIT s garantem]** všechny prahy, váhy, kalkulační sazba, cílové DSCR, životní náklady OSVČ, stropy, splatnosti, podmínky produktů.
- **[OVĚŘIT]** aktuální záruční programy NRB.
- AI shrnutí se skutečným API zatím neověřeno (bez klíče běží šablona); schéma odpovědi a prompt otestovat s klíčem.
- Admin úprava pravidel je zatím JSON editor s validací – přívětivější formulář pro garanta v další fázi.
- „Matice bank“ (konkrétní banky a jejich pravidla) zatím není – pravidla jsou obecná a žádnou banku aplikace nedoporučuje.
