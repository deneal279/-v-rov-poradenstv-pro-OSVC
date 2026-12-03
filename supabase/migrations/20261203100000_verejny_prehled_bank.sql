-- Veřejný přehled poskytovatelů (/banky) a párování v kalkulačce.
-- Tabulka bank_providers zůstává pod RLS jen pro poradce a admina (interní poznámky, kritéria).
-- Veřejnost dostane jen vybrané sloupce zveřejněných řádků přes funkci public.public_bank_catalog(),
-- kterou volá výhradně server (anon nesmí spouštět žádnou funkci – hlídá bezpečnostní audit).
-- Obsah (sazby, zkušenosti) vyplňuje admin; [DOPLNIT s garantem a právníkem] – zdroj sazeb a
-- zda smí vázaný zástupce zveřejňovat srovnání poskytovatelů.

alter table public.bank_providers
  add column public_visible boolean not null default false,
  add column rate_from numeric(5, 2) check (rate_from is null or rate_from between 0 and 50),
  add column rate_to numeric(5, 2) check (rate_to is null or rate_to between 0 and 50),
  add column rates_updated_on date,
  add column processing_days int check (processing_days is null or processing_days between 1 and 365),
  add column public_summary text check (public_summary is null or length(public_summary) <= 600),
  add column pros text[] not null default '{}' check (cardinality(pros) <= 6),
  add column cons text[] not null default '{}' check (cardinality(cons) <= 6),
  add constraint bank_providers_rate_range check (rate_from is null or rate_to is null or rate_from <= rate_to);

create or replace function public.public_bank_catalog()
returns table (
  id uuid,
  name text,
  kind text,
  products text[],
  purposes text[],
  min_amount numeric,
  max_amount numeric,
  max_term_months int,
  min_history_months int,
  allows_osvc boolean,
  rate_from numeric,
  rate_to numeric,
  rates_updated_on date,
  processing_days int,
  public_summary text,
  pros text[],
  cons text[]
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.name, p.kind, p.products, p.purposes, p.min_amount, p.max_amount, p.max_term_months,
         p.min_history_months, p.allows_osvc, p.rate_from, p.rate_to, p.rates_updated_on,
         p.processing_days, p.public_summary, p.pros, p.cons
    from public.bank_providers p
   where p.active and p.public_visible
   order by p.name;
$$;

revoke all on function public.public_bank_catalog() from public, anon, authenticated;
