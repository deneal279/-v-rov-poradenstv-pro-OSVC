-- =====================================================================
-- Fáze 8: pravidla výpočtu (bank_rules) a uložené výsledky (analyses)
-- =====================================================================

-- Verzovaná konfigurace prahů, vah a doporučení. Publikovaná je vždy nejvýš jedna.
create table public.bank_rules (
  id uuid primary key default gen_random_uuid(),
  version int generated always as identity unique,
  status text not null default 'koncept' check (status in ('koncept', 'publikovano', 'archiv')),
  config jsonb not null,
  note text check (note is null or length(note) <= 500),
  created_by uuid references public.profiles (id) on delete set null,
  published_by uuid references public.profiles (id) on delete set null,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index bank_rules_one_published on public.bank_rules (status) where status = 'publikovano';
create trigger bank_rules_updated_at before update on public.bank_rules
  for each row execute function private.set_updated_at();
create trigger bank_rules_audit after insert or update on public.bank_rules
  for each row execute function private.audit_row_change();

-- Publikovaná a archivovaná verze se už nemění (jen archivace publikované).
create or replace function private.bank_rules_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status = 'archiv' then
    raise exception 'Archivovaná pravidla nejde měnit' using errcode = '42501';
  end if;
  if old.status = 'publikovano' and (new.status <> 'archiv' or new.config is distinct from old.config) then
    raise exception 'Publikovaná pravidla jde jen archivovat' using errcode = '42501';
  end if;
  if new.status = 'publikovano' and old.status <> 'publikovano' then
    new.published_by = auth.uid();
    new.published_at = now();
  end if;
  return new;
end;
$$;
create trigger bank_rules_guard before update on public.bank_rules
  for each row execute function private.bank_rules_guard();

-- Uložené výsledky výpočtu. Zapisuje jen server (deterministický výpočet), klient čte přes RLS.
create table public.analyses (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases (id) on delete cascade,
  rules_id uuid references public.bank_rules (id) on delete set null,
  engine_version text not null,
  input_hash text not null,
  input jsonb not null,
  result jsonb not null,
  score int not null check (score between 0 and 100),
  range_min numeric(14, 2),
  range_max numeric(14, 2),
  explanation text,
  explanation_source text check (explanation_source in ('ai', 'sablona')),
  created_at timestamptz not null default now()
);
create index analyses_case_idx on public.analyses (case_id, created_at desc);
create trigger analyses_audit after insert on public.analyses
  for each row execute function private.audit_row_change();
-- Výsledek se nemění; jen jednou se doplní vysvětlení (vzniká až po výpočtu).
create or replace function private.analyses_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Výsledky se nemažou (jen s případem)' using errcode = '42501';
  end if;
  if old.explanation is not null
     or (to_jsonb(new) - 'explanation' - 'explanation_source') is distinct from (to_jsonb(old) - 'explanation' - 'explanation_source') then
    raise exception 'Výsledek výpočtu nejde měnit' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger analyses_guard before update or delete on public.analyses
  for each row when (pg_trigger_depth() = 0) execute function private.analyses_guard();

alter table public.ai_usage drop constraint ai_usage_operation_check;
alter table public.ai_usage add constraint ai_usage_operation_check check (operation in ('classify', 'extract', 'explain'));

-- ---------------------------------------------------------------- RLS
alter table public.bank_rules enable row level security;
alter table public.analyses enable row level security;

-- Pravidla: číst smí poradce a admin (aal2), měnit jen admin.
create policy bank_rules_select on public.bank_rules for select to authenticated
  using (private.is_admin() or (private.aal2() and exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.app_role = 'poradce' and p.deleted_at is null)));
create policy bank_rules_insert on public.bank_rules for insert to authenticated
  with check (private.is_admin() and status = 'koncept' and created_by = auth.uid());
create policy bank_rules_update on public.bank_rules for update to authenticated
  using (private.is_admin()) with check (private.is_admin());

create policy analyses_select on public.analyses for select to authenticated
  using (private.can_access_case(case_id));

grant select on public.bank_rules, public.analyses to authenticated;
grant insert (config, note, status, created_by) on public.bank_rules to authenticated;
grant update (status, config, note) on public.bank_rules to authenticated;
