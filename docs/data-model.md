# Datový model (Supabase / Postgres)

> Konvence: `snake_case`, primární klíče `uuid` (`gen_random_uuid()`), časy `timestamptz` (UTC, zobrazení v `Europe/Prague`), peníze `numeric(14,2)` v Kč (nikdy `float`), `created_at` / `updated_at` na každé tabulce. Výčty jako Postgres `enum` nebo `text` + `check`.
> **RLS je zapnuté na každé tabulce bez výjimky.** Klient přistupuje s anonymním/uživatelským klíčem; služební klíč (`service_role`) používají jen serverové úlohy na pozadí.

---

## 1. Role a pomocné funkce pro RLS

Role v aplikaci:
- **firma** – člen klientské organizace (`memberships.role in ('owner','member')`),
- **poradce** – člen poradenské organizace (`memberships.role = 'advisor'`), vidí jen **přiřazené** případy,
- **admin** – `profiles.is_platform_admin = true`.

Pomocné funkce (schéma `private`, `security definer`, `stable`, s pevným `search_path`):

| Funkce | Vrací `true`, když… |
|---|---|
| `private.is_admin()` | přihlášený uživatel je admin platformy |
| `private.is_org_member(org_id)` | uživatel je členem organizace |
| `private.is_org_owner(org_id)` | uživatel je vlastníkem organizace |
| `private.can_access_case(case_id)` | uživatel je člen organizace firmy případu, **nebo** je přiřazený poradce, **nebo** admin |
| `private.is_case_advisor(case_id)` | uživatel je `cases.assigned_advisor_id` |

Každý zápis do citlivých tabulek se navíc loguje do `audit_log` (triggerem nebo serverovou vrstvou). Čtení dokumentů a detailu případu loguje serverová vrstva.

---

## 2. ER diagram

```mermaid
erDiagram
    organizations ||--o{ memberships : "má členy"
    profiles ||--o{ memberships : "je členem"
    organizations ||--o{ companies : "spravuje"
    companies ||--o{ cases : "má případy"
    organizations ||--o{ cases : "poradenská org."
    profiles ||--o{ cases : "přiřazený poradce"
    cases ||--o{ case_status_history : "historie"
    cases ||--o{ documents : "obsahuje"
    documents ||--o{ extracted_values : "zdroj"
    cases ||--o{ extracted_values : "hodnoty"
    cases ||--o{ analyses : "výpočty"
    bank_rules }o--o{ analyses : "verze pravidel"
    cases ||--o{ checklist_items : "checklist"
    documents |o--o{ checklist_items : "plní"
    cases ||--o{ generated_packages : "balíčky"
    analyses ||--o{ generated_packages : "podklad"
    consent_versions ||--o{ consents : "verze textu"
    profiles ||--o{ consents : "udělil"
    cases ||--o{ advisor_notes : "poznámky"
    profiles ||--o{ advisor_notes : "autor"
    profiles ||--o{ notifications : "příjemce"
    profiles ||--o{ audit_log : "aktér"
    cases ||--o{ jobs : "úlohy"

    organizations {
        uuid id PK
        text type
        text name
    }
    profiles {
        uuid id PK
        text email
        text full_name
        bool is_platform_admin
    }
    memberships {
        uuid id PK
        uuid organization_id FK
        uuid profile_id FK
        text role
    }
    companies {
        uuid id PK
        uuid organization_id FK
        text ico
        text legal_form
        jsonb registry_data
    }
    cases {
        uuid id PK
        uuid company_id FK
        uuid advisory_org_id FK
        uuid assigned_advisor_id FK
        text status
        numeric requested_amount
    }
    case_status_history {
        uuid id PK
        uuid case_id FK
        text from_status
        text to_status
        uuid changed_by
    }
    documents {
        uuid id PK
        uuid case_id FK
        text doc_type
        text storage_path
        text status
    }
    extracted_values {
        uuid id PK
        uuid case_id FK
        uuid document_id FK
        text key
        numeric value_numeric
        text status
    }
    analyses {
        uuid id PK
        uuid case_id FK
        int score
        numeric amount_min
        numeric amount_max
        text ruleset_version
    }
    checklist_items {
        uuid id PK
        uuid case_id FK
        text code
        text status
        uuid document_id FK
    }
    generated_packages {
        uuid id PK
        uuid case_id FK
        uuid analysis_id FK
        int version
        text storage_path
    }
    consent_versions {
        uuid id PK
        text consent_type
        int version
        text body_md
        text body_sha256
    }
    consents {
        uuid id PK
        uuid profile_id FK
        uuid consent_version_id FK
        bool granted
        timestamptz created_at
    }
    bank_rules {
        uuid id PK
        text bank_code
        text product_type
        int version
        text status
        jsonb rules
    }
    advisor_notes {
        uuid id PK
        uuid case_id FK
        uuid author_id FK
        text visibility
        text body
    }
    audit_log {
        bigint id PK
        uuid actor_id FK
        text action
        text entity_type
        uuid entity_id
        uuid case_id
    }
    notifications {
        uuid id PK
        uuid profile_id FK
        text type
        timestamptz read_at
    }
    jobs {
        uuid id PK
        uuid case_id FK
        text job_type
        text status
        int attempts
    }
```

---

## 3. Tabulky

U každé tabulky: sloupce · vztahy · indexy · RLS (slovně pro **firmu / poradce / admina**). „Služba“ = serverová úloha se služebním klíčem.

### 3.1 `organizations`
Klientská firma (účet) nebo poradenská organizace (finanční skupina / pobočka).

| Sloupec | Typ | Poznámka |
|---|---|---|
| id | uuid PK | |
| type | text | `client` \| `advisory` |
| name | text | |
| created_at, updated_at | timestamptz | |
| deleted_at | timestamptz null | měkký výmaz před anonymizací |

- **Indexy:** `type`.
- **RLS:** firma – čte jen organizace, kde je členem; upravuje název, je-li `owner`. Poradce – čte svou poradenskou organizaci a klientské organizace **přiřazených** případů (jen název). Admin – vše.

### 3.2 `profiles`
1:1 k `auth.users`.

| Sloupec | Typ | Poznámka |
|---|---|---|
| id | uuid PK, FK → auth.users | |
| email | text | kopie pro zobrazení |
| full_name | text null | |
| phone | text null | |
| is_platform_admin | bool default false | měnit smí jen služba/admin |
| notification_prefs | jsonb | |
| created_at, updated_at, deleted_at | timestamptz | |

- **Indexy:** unikátní `email`.
- **RLS:** firma – čte a upravuje jen svůj profil (bez `is_platform_admin`), čte jména spolučlenů své organizace a jméno/kontakt přiřazeného poradce. Poradce – svůj profil + kontaktní údaje firem u přiřazených případů. Admin – vše.

### 3.3 `memberships`

| Sloupec | Typ | Poznámka |
|---|---|---|
| id | uuid PK | |
| organization_id | uuid FK → organizations | |
| profile_id | uuid FK → profiles | |
| role | text | `owner` \| `member` \| `advisor` \| `advisory_manager` |
| created_at | timestamptz | |

- **Indexy:** unikátní `(organization_id, profile_id)`; `profile_id`.
- **RLS:** firma – čte členství své organizace; `owner` přidává/odebírá `member`. Poradce – čte své členství. Admin – vše. Nikdo kromě admina/služby nesmí vytvořit roli `advisor`.

### 3.4 `companies`
Podnikatelský subjekt podle IČO (s.r.o., a.s., OSVČ…).

| Sloupec | Typ | Poznámka |
|---|---|---|
| id | uuid PK | |
| organization_id | uuid FK → organizations | vlastník dat |
| ico | text | 8 číslic, kontrolní součet ověřen v aplikaci |
| dic | text null | |
| name | text | |
| legal_form | text | kód právní formy (ARES) |
| is_natural_person | bool | OSVČ → osobní údaje (GDPR) |
| tax_regime | text null | `ucetnictvi` \| `danova_evidence` \| `pausalni_vydaje` \| `pausalni_dan` \| `nevim` |
| address | jsonb | |
| nace_codes | text[] | |
| founded_on | date null | |
| registry_data | jsonb | surová odpověď registrů (ARES, ISIR, DPH) |
| registry_checked_at | timestamptz null | |
| registry_flags | jsonb | např. `{insolvency: false, unreliable_vat_payer: false}` |
| authority_confirmed_at | timestamptz null | potvrzení oprávnění jednat [DOPLNIT způsob ověření] |
| source | text | `ares` \| `manual` |
| created_at, updated_at, deleted_at | timestamptz | |

- **Indexy:** unikátní `(organization_id, ico)`; `ico` (detekce duplicit napříč účty – čte jen služba).
- **RLS:** firma – CRUD jen v rámci své organizace (mazání jen `owner`, měkké). Poradce – čtení u firem s přiřazeným případem. Admin – vše.

### 3.5 `cases`
Jedna žádost o úvěr (firma může mít v čase více případů).

| Sloupec | Typ | Poznámka |
|---|---|---|
| id | uuid PK | |
| company_id | uuid FK → companies | |
| organization_id | uuid FK → organizations | denormalizace pro RLS (klientská org.) |
| advisory_org_id | uuid FK null → organizations | |
| assigned_advisor_id | uuid FK null → profiles | |
| status | text | viz stavový diagram v `user-flows.md` |
| purpose_category | text | `provoz` \| `investice_stroje` \| `vozidla` \| `nemovitost` \| `refinancovani` \| `predfinancovani_zakazky` \| `jine` |
| purpose_description | text null | |
| consumer_purpose_flag | bool default false | „Možný spotřebitelský účel“ |
| consumer_purpose_reason | text null | proč byl příznak nastaven |
| requested_amount | numeric(14,2) null | |
| requested_term_months | int null | |
| calculator_input | jsonb null | vstupy z kalkulačky před registrací |
| handed_over_at | timestamptz null | „Chci nabídky“ |
| submitted_bank_code | text null | |
| decision_amount | numeric(14,2) null | |
| decision_reason | text null | povinné u zamítnutí |
| drawn_amount | numeric(14,2) null | |
| closed_reason | text null | |
| created_at, updated_at | timestamptz | |

- **Indexy:** `company_id`; `organization_id`; `(assigned_advisor_id, status)`; `(advisory_org_id, status, handed_over_at)`; částečný index `where consumer_purpose_flag`.
- **RLS:** firma – čte případy své organizace; vkládá nový případ; **nesmí měnit `status`, poradce ani rozhodnutí přímo** – stav mění jen DB funkce `transition_case_status()` s kontrolou povolených přechodů. Poradce – čte a upravuje jen přiřazené případy; přiřazení nových případů dělá služba / `advisory_manager`. Admin – vše.

### 3.6 `case_status_history`
Neměnná historie stavů.

| Sloupec | Typ |
|---|---|
| id | uuid PK |
| case_id | uuid FK → cases |
| from_status, to_status | text |
| changed_by | uuid FK → profiles (null = systém) |
| reason | text null |
| created_at | timestamptz |

- **Indexy:** `(case_id, created_at)`.
- **RLS:** čtení – kdo má `can_access_case`. Zápis jen přes `transition_case_status()`. Úprava/mazání – nikdo.

### 3.7 `documents`

| Sloupec | Typ | Poznámka |
|---|---|---|
| id | uuid PK | |
| case_id | uuid FK → cases | |
| organization_id | uuid FK | pro RLS a cestu v úložišti |
| uploaded_by | uuid FK → profiles | |
| doc_type | text | `danove_priznani_dppo` \| `danove_priznani_dpfo` \| `rozvaha` \| `vysledovka` \| `vypis_z_uctu` \| `potvrzeni_bezdluznosti_fu` \| `potvrzeni_bezdluznosti_cssz` \| `potvrzeni_bezdluznosti_zp` \| `prehled_cssz` \| `prehled_zp` \| `smlouva_zakazka` \| `nabidka_investice` \| `jine` \| `nezarazeno` |
| period_from, period_to | date null | |
| storage_bucket | text | `documents` |
| storage_path | text | `{organization_id}/{case_id}/{document_id}` |
| original_filename | text | |
| mime_type | text | ověřeno podle obsahu, ne podle přípony |
| size_bytes | bigint | |
| sha256 | text | detekce duplicit |
| page_count | int null | |
| status | text | `nahravani` \| `nahrano` \| `zpracovava_se` \| `vytezeno` \| `nelze_precist` \| `chyba` \| `zkontrolovano` |
| classification_confidence | numeric(4,3) null | |
| detected_ico | text null | upozornění na dokument jiné firmy |
| created_at, updated_at, deleted_at | timestamptz | |

- **Indexy:** `case_id`; `(case_id, doc_type)`; `(case_id, sha256)`; `status` (částečný pro nedokončené).
- **RLS:** firma – čte/vkládá dokumenty případů své organizace; maže jen do předání poradci (pak jen přes žádost). Poradce – čte u přiřazených případů, může měnit `doc_type`/`status` (zkontrolováno). Admin – metadata ano; obsah souboru jen s důvodem (logováno).
- **Storage:** bucket `documents` je **privátní**; politiky na `storage.objects` kontrolují první dva segmenty cesty (`organization_id`, `case_id`) proti `can_access_case`. Náhled/stažení jen přes podepsanou URL s krátkou platností (návrh 60 s), generovanou na serveru a logovanou.

### 3.8 `extracted_values`
Každé číslo, ze kterého se počítá – se zdrojem a historií oprav.

| Sloupec | Typ | Poznámka |
|---|---|---|
| id | uuid PK | |
| case_id | uuid FK → cases | |
| document_id | uuid FK null → documents | null, pokud zdroj je registr nebo ruční zadání |
| key | text | např. `trzby`, `vysledek_hospodareni_pred_zdanenim`, `odpisy`, `nakladove_uroky`, `aktiva_celkem`, `vlastni_kapital`, `cizi_zdroje`, `bankovni_uvery`, `prumerny_mesicni_obrat_na_uctu`, `prijmy_osvc`, `vydaje_osvc` |
| period | text | např. `2025`, `2026-01..2026-09` |
| value_numeric | numeric(16,2) null | |
| value_text | text null | |
| unit | text | `CZK` \| `pocet` \| … |
| source_type | text | `document` \| `registry` \| `user` \| `advisor` |
| source_ref | jsonb | `{page: 2, field: "ř. 10", registry: "ARES"}` |
| confidence | numeric(4,3) null | jistota vytěžení |
| status | text | `vytezeno` \| `potvrzeno` \| `opraveno` \| `zamitnuto` |
| supersedes_id | uuid FK null → extracted_values | oprava = nový řádek, starý zůstává |
| is_current | bool | právě platná hodnota pro `(case_id, key, period)` |
| created_by | uuid FK null → profiles | null = AI vytěžení |
| created_at | timestamptz | |

- **Indexy:** `(case_id, key, period) where is_current` (unikátní); `document_id`.
- **RLS:** firma – čte hodnoty svých případů; „opravit“ = vložit nový řádek se `source_type = 'user'` (přes Server Action, která přepne `is_current`); do předání poradci. Poradce – čte a vkládá opravy u přiřazených případů (`source_type = 'advisor'`). Admin – čtení. Mazání – nikdo (jen anonymizace při výmazu).

### 3.9 `analyses`
Výsledek deterministického výpočtu. Neměnný; nový výpočet = nový řádek.

| Sloupec | Typ | Poznámka |
|---|---|---|
| id | uuid PK | |
| case_id | uuid FK → cases | |
| engine_version | text | verze kódu výpočtu (semver) |
| ruleset_version | text | verze použitých `bank_rules` |
| inputs_snapshot | jsonb | přesné vstupy (ID hodnot + čísla) → reprodukovatelnost |
| score | int | 0–100 |
| score_level | text | např. `pripraveno` \| `temer_pripraveno` \| `zatim_ne` |
| score_breakdown | jsonb | faktory, váhy, body, vysvětlení |
| ratios | jsonb | DSCR, zadluženost, marže… |
| amount_min, amount_max | numeric(14,2) | realistické rozpětí |
| recommended_products | jsonb | typy úvěru + odpovídající banky z matice |
| missing_items | jsonb | co chybí / zlepšit, seřazeno dle dopadu |
| explanation_md | text null | text od AI (jen vysvětlení, nikdy čísla mimo `inputs_snapshot`) |
| explanation_model | text null | ID modelu |
| created_by | uuid FK null | |
| created_at | timestamptz | |

- **Indexy:** `(case_id, created_at desc)`.
- **RLS:** firma – čte analýzy svých případů, ale **bez** interních polí o konkrétních bankách, pokud to tak rozhodneme [DOPLNIT] (řešit view `analyses_for_client`). Poradce – čte u přiřazených. Admin – čte. Vkládá jen služba / Server Action přes výpočetní modul.

### 3.10 `checklist_items`

| Sloupec | Typ | Poznámka |
|---|---|---|
| id | uuid PK | |
| case_id | uuid FK → cases | |
| code | text | např. `danove_priznani_posledni_2_roky` |
| title, help_md | text | texty z admin správy textů |
| required | bool | |
| status | text | `chybi` \| `nahrano` \| `zkontrolovano` \| `nepotrebuji` \| `pozadovano_poradcem` |
| document_id | uuid FK null → documents | |
| requested_by | uuid FK null → profiles | poradce, který žádá doplnění |
| request_message | text null | |
| due_on | date null | |
| sort_order | int | |
| created_at, updated_at | timestamptz | |

- **Indexy:** unikátní `(case_id, code)`; `(case_id, status)`.
- **RLS:** firma – čte; mění jen `status` na `nepotrebuji` u nepovinných a navázání dokumentu. Poradce – čte, přidává položky (`pozadovano_poradcem`), mění stav u přiřazených. Admin – vše.

### 3.11 `generated_packages`

| Sloupec | Typ |
|---|---|
| id | uuid PK |
| case_id | uuid FK → cases |
| analysis_id | uuid FK → analyses |
| version | int |
| status | text (`generuje_se` \| `hotovo` \| `chyba`) |
| storage_path | text (bucket `packages`, privátní) |
| sha256 | text |
| included_document_ids | uuid[] |
| created_by | uuid FK |
| created_at | timestamptz |

- **Indexy:** unikátní `(case_id, version)`.
- **RLS:** firma – čte balíčky svých případů. Poradce – čte u přiřazených. Admin – čte. Vkládá jen služba. Stažení jen přes podepsanou URL.

### 3.12 `consent_versions`
Neměnné verze textů souhlasů.

| Sloupec | Typ |
|---|---|
| id | uuid PK |
| consent_type | text (`zpracovani_udaju` \| `podminky_pouziti` \| `sdileni_s_poradcem` \| `marketing`) |
| version | int |
| body_md | text |
| body_sha256 | text |
| published_at | timestamptz null |
| created_by | uuid FK |

- **Indexy:** unikátní `(consent_type, version)`.
- **RLS:** všichni přihlášení (i anonymní na registraci) čtou **publikované** verze. Vkládá jen admin. Úprava publikované verze – nikdo (trigger zakáže).

### 3.13 `consents`
Log udělení i odvolání (append-only).

| Sloupec | Typ |
|---|---|
| id | uuid PK |
| profile_id | uuid FK → profiles |
| organization_id | uuid FK null |
| case_id | uuid FK null (souhlas se sdílením konkrétního případu) |
| consent_version_id | uuid FK → consent_versions |
| granted | bool (true = udělení, false = odvolání) |
| ip_hash | text (hash IP, ne plná IP – [DOPLNIT právně]) |
| user_agent | text |
| created_at | timestamptz |

- **Indexy:** `(profile_id, consent_version_id, created_at desc)`; `case_id`.
- **RLS:** firma – čte své záznamy, vkládá jen za sebe (přes Server Action). Poradce – čte souhlas se sdílením u přiřazených případů. Admin – čte. Úprava/mazání – nikdo.

### 3.14 `bank_rules`
Matice bank: pravidla a produkty, verzované.

| Sloupec | Typ | Poznámka |
|---|---|---|
| id | uuid PK | |
| bank_code | text | |
| bank_name | text | |
| product_type | text | `provozni` \| `investicni` \| `kontokorent` \| `se_zarukou` \| `leasing` … |
| version | int | |
| status | text | `koncept` \| `publikovano` \| `archiv` |
| valid_from, valid_to | date | |
| rules | jsonb | validováno Zod schématem: min. doba podnikání, min. obrat, min. DSCR, max. zadluženost, povolené právní formy a daňové režimy, min./max. částka, požadované dokumenty, vyloučené obory… [DOPLNIT – dodá finanční skupina] |
| notes_md | text | |
| created_by, published_by | uuid FK | |
| created_at, published_at | timestamptz | |

- **Indexy:** unikátní `(bank_code, product_type, version)`; `(status, valid_from, valid_to)`.
- **RLS:** firma – **žádný přímý přístup** (výpočet běží na serveru). Poradce – čte publikované. Admin – vše.

### 3.15 `advisor_notes`

| Sloupec | Typ |
|---|---|
| id | uuid PK |
| case_id | uuid FK → cases |
| author_id | uuid FK → profiles |
| visibility | text (`interni` \| `sdilena_s_firmou`) |
| body | text |
| created_at, updated_at | timestamptz |

- **Indexy:** `(case_id, created_at)`.
- **RLS:** firma – čte jen `sdilena_s_firmou` u svých případů. Poradce – CRUD vlastních poznámek u přiřazených případů, čte všechny poznámky případu. Admin – čte.

### 3.16 `audit_log`
Append-only. Kdo viděl/změnil jaký případ a dokument.

| Sloupec | Typ |
|---|---|
| id | bigint identity PK |
| actor_id | uuid null (null = systém) |
| actor_role | text |
| action | text (`case.view`, `document.view`, `document.download`, `value.correct`, `status.change`, `consent.grant`, `export.create`…) |
| entity_type | text |
| entity_id | uuid null |
| case_id | uuid null |
| organization_id | uuid null |
| metadata | jsonb (bez obsahu dokumentů a citlivých hodnot) |
| ip_hash | text null |
| created_at | timestamptz |

- **Indexy:** `(case_id, created_at)`; `(actor_id, created_at)`; BRIN na `created_at`.
- **RLS:** vkládání jen přes funkci `private.write_audit()` (security definer). Firma – [DOPLNIT: zobrazit firmě, kdo viděl její data? návrh: ano, zjednodušeně]. Poradce – čte záznamy svých případů. Admin – čte vše. Úprava/mazání – nikdo (ani admin; zajištěno triggerem a odebráním práv).

### 3.17 `notifications`

| Sloupec | Typ |
|---|---|
| id | uuid PK |
| profile_id | uuid FK → profiles |
| case_id | uuid FK null |
| type | text (`doplneni_pozadovano`, `stav_zmenen`, `analyza_hotova`, `novy_pripad`…) |
| title, body | text |
| link | text |
| channels | text[] (`app`, `email`) |
| email_sent_at | timestamptz null |
| read_at | timestamptz null |
| created_at | timestamptz |

- **Indexy:** `(profile_id, created_at desc)`; částečný `(profile_id) where read_at is null`.
- **RLS:** každý čte a označuje jako přečtené jen své. Vkládá jen služba.

### 3.18 `jobs` *(návrh – doplňuji nad rámec zadaného seznamu)*
Fronta úloh na pozadí (vytěžení, analýza, balíček, e-maily, export, výmaz). Alternativou je Supabase Queues (pgmq) – viz `architecture.md`.

| Sloupec | Typ |
|---|---|
| id | uuid PK |
| job_type | text (`extract_document`, `run_analysis`, `generate_package`, `send_email`, `export_data`, `erase_data`) |
| case_id | uuid FK null |
| payload | jsonb (jen ID, nikdy obsah dokumentů) |
| status | text (`ceka`, `bezi`, `hotovo`, `chyba`, `vzdano`) |
| attempts, max_attempts | int |
| run_after | timestamptz |
| locked_at, locked_by | timestamptz, text |
| last_error | text |
| created_at, updated_at | timestamptz |

- **Indexy:** `(status, run_after)`; `case_id`.
- **RLS:** firma a poradce – čtení stavu úloh svých/přiřazených případů (pro „zpracovává se“). Zápis jen služba. Admin – vše.

---

## 3.19 Doplněno ve fázi 3 (účty a souhlasy)
Implementace: `supabase/migrations/20261130100000_ucty_role_firmy_pripady_souhlasy.sql`, `…100100_rozpracovane_registrace.sql`.
- `profiles.app_role` (`firma` | `poradce` | `admin`) – nastavuje jen trigger, synchronizuje se do JWT `app_metadata.app_role`.
- `invitations` – pozvánky poradců a adminů (hash tokenu, platnost 7 dní, jednorázové). RLS: jen admin s 2FA.
- `data_requests` – GDPR žádosti (export, výmaz). Firma vkládá a čte své, vyřizuje admin.
- `consent_state` (view, security_invoker) – poslední rozhodnutí za uživatele a typ souhlasu.
- `private.pending_registrations` – souhlasy z registračního formuláře do potvrzení e-mailu.
- `private.case_transitions` – povolené přechody stavů podle role.
- `consents` se zapisují jen serverem (klient nemá INSERT) a jsou append-only i pro vlastníka DB.
- Poradci a admini mají přístup k datům v RLS jen s `aal2` (dvoufázové ověření).

## 3.20 Doplněno ve fázi 6–7 (dokumenty a vytěžení) – odchylky od návrhu výše

Implementace: `supabase/migrations/20261130100300_dokumenty_vytezeni.sql` a `…100400_storage_dokumenty.sql`. Proti návrhu v 3.7–3.10 a 3.18:

- **`documents`**: místo `storage_bucket` pevný privátní bucket `documents`; navíc `doc_type_source` (ai/user), `ai_doc_type`, `ai_type_confidence`, `period_label`, `sha256` (duplicity), `page_count`, `status_detail`, `suspicious_content` (pokus o prompt injection). Stavy: `nahrano → zpracovava_se → ke_kontrole → zkontrolovano`, případně `nelze_precist` (ruční zadání) a `chyba`.
- **Storage**: klient k objektům **nemá žádný přímý přístup** (žádné politiky na `storage.objects`). Nahrává i čte jen server (service role) po kontrole oprávnění přes RLS na `documents`; náhled a stažení přes podepsané URL s platností 60 s, každé vydání se zapisuje do `audit_log` (`document.view`, `document.download`). Jednodušší a bezpečnější než politiky podle segmentů cesty.
- **`extracted_values`**: místo verzování novým řádkem (`supersedes_id`) jeden řádek na pole a dokument: `ai_value_*` (co přečetla AI, nemění se) + `value_*` (aktuální hodnota) + `status` (`navrh`, `potvrzeno`, `opraveno`, `nenalezeno`) + `decided_by/decided_at` (nastavuje trigger). Historie změn je v `audit_log` (trigger). Pohled **`confirmed_values`** vrací jen potvrzené/opravené hodnoty – **jediný zdroj pro výpočet** (fáze 8).
- **`checklist_items`**: bez `document_id`; stav (`chybi`, `nahrano`, `nepotrebuji`) se synchronizuje podle typů nahraných dokumentů. „Nepotřebuji“ jde jen u nepovinných položek (vynuceno RLS).
- **`jobs`**: fronta `extract_document`, zámek `for update skip locked`, max. 3 pokusy s exponenciálním odkladem, uvíznuté úlohy (> 10 min) se převezmou znovu.
- **`ai_usage`** *(nová)*: tokeny, model, cena v USD a výsledek každého volání AI po případech a dokumentech. Vidí jen admin a přiřazený poradce, firma ne.

## 3.21 Doplněno ve fázi 8 (výsledek)

- **`bank_rules`**: místo pravidel po bankách jedna verzovaná konfigurace výpočtu (`config` jsonb dle `analysisConfigSchema`), `version`, stav `koncept → publikovano → archiv` (publikovaná nejvýš jedna, nemění se – trigger). Číst smí admin a poradce s 2FA, měnit jen admin.
- **`analyses`**: `rules_id`, `engine_version`, `input_hash`, `input`, `result` (celý výsledek), `score`, `range_min/max`, `explanation` + `explanation_source` (ai/šablona). Zapisuje jen server, výsledek se nemění (jen se jednou doplní vysvětlení); firma a přiřazený poradce čtou přes RLS.
- `ai_usage.operation` rozšířeno o `explain`.

## 4. Ověření RLS testy

Pro každou tabulku automatický test (pgTAP v `supabase/tests` nebo Vitest proti lokálnímu Supabase):
1. firma A nevidí nic z firmy B (select vrací 0 řádků, insert/update selže),
2. poradce nevidí nepřiřazený případ ani jeho dokumenty a soubory v úložišti,
3. firma nemůže změnit `status`, `assigned_advisor_id`, `is_platform_admin`,
4. nikdo nemůže upravit/smazat `audit_log`, `consents`, publikované `consent_versions`, `case_status_history`,
5. anonymní uživatel nevidí nic kromě publikovaných `consent_versions`.

## 5. Výmaz a export (GDPR)
- **Export:** úloha `export_data` sestaví JSON všech řádků organizace + ZIP dokumentů → podepsaná URL s krátkou platností.
- **Výmaz:** měkký výmaz → po uplynutí zákonných lhůt [DOPLNIT] tvrdý výmaz souborů a anonymizace řádků (audit log a souhlasy se anonymizují, nemažou – [DOPLNIT právně]).
