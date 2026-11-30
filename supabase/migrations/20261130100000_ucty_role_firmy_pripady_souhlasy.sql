-- =====================================================================
-- Fáze 5: uživatelé, role, firmy, případy, souhlasy, audit, pozvánky, GDPR žádosti
-- Zdroj: docs/data-model.md. RLS je zapnuté na KAŽDÉ tabulce.
--
-- Zásady:
--  * Klient (role authenticated) smí jen to, co povolí RLS + sloupcová práva.
--  * Právní záznamy (consents, audit_log) zapisuje jen server (vlastník tabulek / service_role),
--    aby šlo věřit IP adrese a času.
--  * Stav případu mění jen funkce public.transition_case_status (tabulka povolených přechodů).
--  * Poradce a admin vidí data jen při dvoufázovém přihlášení (JWT claim aal = aal2).
-- =====================================================================

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

-- ---------------------------------------------------------------------
-- Pomocné: updated_at
-- ---------------------------------------------------------------------
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- organizations
-- ---------------------------------------------------------------------
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('client', 'advisory')),
  name text not null check (length(name) between 1 and 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index organizations_type_idx on public.organizations (type);
create trigger organizations_updated_at before update on public.organizations
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------
-- profiles (1:1 k auth.users)
-- ---------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text check (full_name is null or length(full_name) <= 200),
  phone text check (phone is null or length(phone) <= 40),
  app_role text not null default 'firma' check (app_role in ('firma', 'poradce', 'admin')),
  is_platform_admin boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create unique index profiles_email_idx on public.profiles (lower(email));
create trigger profiles_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------
-- memberships
-- ---------------------------------------------------------------------
create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  role text not null check (role in ('owner', 'member', 'advisor', 'advisory_manager')),
  created_at timestamptz not null default now(),
  unique (organization_id, profile_id)
);
create index memberships_profile_idx on public.memberships (profile_id);

-- ---------------------------------------------------------------------
-- companies
-- ---------------------------------------------------------------------
create table public.companies (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  ico text not null check (ico ~ '^\d{8}$'),
  dic text,
  name text not null check (length(name) between 1 and 300),
  legal_form text,
  is_natural_person boolean not null default false,
  tax_regime text check (tax_regime in ('ucetnictvi', 'danova_evidence', 'pausalni_vydaje', 'pausalni_dan', 'nevim')),
  address jsonb not null default '{}'::jsonb,
  nace_codes text[] not null default '{}',
  founded_on date,
  registry_data jsonb not null default '{}'::jsonb,
  registry_flags jsonb not null default '{}'::jsonb,
  registry_checked_at timestamptz,
  authority_confirmed_at timestamptz,
  source text not null default 'manual' check (source in ('ares', 'manual', 'demo')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (organization_id, ico)
);
create index companies_ico_idx on public.companies (ico);
create trigger companies_updated_at before update on public.companies
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------
-- cases
-- ---------------------------------------------------------------------
create table public.cases (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  advisory_org_id uuid references public.organizations (id),
  assigned_advisor_id uuid references public.profiles (id),
  status text not null default 'koncept' check (status in (
    'koncept', 'sber_podkladu', 'vysledek', 'k_posouzeni', 'predano', 'v_kontrole',
    'doplneni', 'podano', 'schvaleno', 'zamitnuto', 'nacerpano', 'uzavreno')),
  purpose_category text check (purpose_category in (
    'provoz', 'stroje', 'vozidla', 'nemovitost', 'refinancovani', 'jine')),
  purpose_description text check (purpose_description is null or length(purpose_description) <= 2000),
  consumer_purpose_flag boolean not null default false,
  consumer_purpose_reason text,
  requested_amount numeric(14, 2) check (requested_amount is null or requested_amount >= 0),
  requested_term_months int check (requested_term_months is null or requested_term_months between 1 and 480),
  calculator_input jsonb,
  handed_over_at timestamptz,
  submitted_bank_code text,
  decision_amount numeric(14, 2),
  decision_reason text,
  drawn_amount numeric(14, 2),
  closed_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index cases_company_idx on public.cases (company_id);
create index cases_org_idx on public.cases (organization_id);
create index cases_advisor_status_idx on public.cases (assigned_advisor_id, status);
create index cases_consumer_flag_idx on public.cases (id) where consumer_purpose_flag;
create trigger cases_updated_at before update on public.cases
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------
-- case_status_history (neměnná)
-- ---------------------------------------------------------------------
create table public.case_status_history (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases (id) on delete cascade,
  from_status text,
  to_status text not null,
  changed_by uuid references public.profiles (id),
  reason text,
  created_at timestamptz not null default now()
);
create index case_status_history_case_idx on public.case_status_history (case_id, created_at);

-- ---------------------------------------------------------------------
-- consent_versions (neměnné po publikaci)
-- ---------------------------------------------------------------------
create table public.consent_versions (
  id uuid primary key default gen_random_uuid(),
  consent_type text not null check (consent_type in ('zpracovani_udaju', 'predani_poradci', 'marketing')),
  version int not null check (version > 0),
  title text not null,
  body_md text not null,
  body_sha256 text not null,
  required boolean not null default false,
  published_at timestamptz,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  unique (consent_type, version)
);

create or replace function private.protect_published_consent_version()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if old.published_at is not null then
      raise exception 'Publikovanou verzi souhlasu nelze smazat';
    end if;
    return old;
  end if;
  if old.published_at is not null then
    raise exception 'Publikovanou verzi souhlasu nelze měnit – vytvořte novou verzi';
  end if;
  new.body_sha256 = encode(sha256(convert_to(new.body_md, 'UTF8')), 'hex');
  return new;
end;
$$;
create trigger consent_versions_protect before update or delete on public.consent_versions
  for each row execute function private.protect_published_consent_version();

create or replace function private.consent_version_hash()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.body_sha256 = encode(sha256(convert_to(new.body_md, 'UTF8')), 'hex');
  return new;
end;
$$;
create trigger consent_versions_hash before insert on public.consent_versions
  for each row execute function private.consent_version_hash();

-- ---------------------------------------------------------------------
-- consents (append-only log udělení i odvolání)
-- ---------------------------------------------------------------------
create table public.consents (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  consent_version_id uuid not null references public.consent_versions (id),
  consent_type text not null,
  granted boolean not null,
  case_id uuid references public.cases (id) on delete set null,
  ip inet,
  user_agent text,
  source text not null default 'web' check (source in ('web', 'registrace', 'moje_data', 'predani', 'system')),
  created_at timestamptz not null default now()
);
create index consents_profile_type_idx on public.consents (profile_id, consent_type, created_at desc);

create or replace function private.consents_fill_type()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v public.consent_versions;
begin
  select * into v from public.consent_versions where id = new.consent_version_id;
  if v.published_at is null then
    raise exception 'Souhlas lze udělit jen k publikované verzi textu';
  end if;
  new.consent_type = v.consent_type;
  return new;
end;
$$;
create trigger consents_fill_type before insert on public.consents
  for each row execute function private.consents_fill_type();

create or replace function private.forbid_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'Tabulka % je jen pro zápis (append-only)', tg_table_name;
end;
$$;
create trigger consents_append_only before update or delete on public.consents
  for each row execute function private.forbid_change();
create trigger case_status_history_append_only before update or delete on public.case_status_history
  for each row execute function private.forbid_change();

-- Aktuální stav souhlasů (poslední záznam za uživatele a typ).
create view public.consent_state with (security_invoker = true) as
select distinct on (c.profile_id, c.consent_type)
  c.profile_id,
  c.consent_type,
  c.granted,
  c.consent_version_id,
  v.version,
  c.created_at as decided_at
from public.consents c
join public.consent_versions v on v.id = c.consent_version_id
order by c.profile_id, c.consent_type, c.created_at desc;

-- ---------------------------------------------------------------------
-- audit_log (append-only; zapisuje jen server a databázové funkce)
-- ---------------------------------------------------------------------
create table public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid,
  actor_role text,
  action text not null,
  entity_type text,
  entity_id uuid,
  case_id uuid,
  organization_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  ip inet,
  created_at timestamptz not null default now()
);
create index audit_log_case_idx on public.audit_log (case_id, created_at);
create index audit_log_actor_idx on public.audit_log (actor_id, created_at);
create index audit_log_org_idx on public.audit_log (organization_id, created_at);
create trigger audit_log_append_only before update or delete on public.audit_log
  for each row execute function private.forbid_change();

-- ---------------------------------------------------------------------
-- invitations (pozvánky poradců a adminů; žádná veřejná registrace)
-- ---------------------------------------------------------------------
create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  role text not null check (role in ('poradce', 'admin')),
  organization_id uuid references public.organizations (id),
  token_hash text not null unique,
  invited_by uuid references public.profiles (id),
  expires_at timestamptz not null,
  accepted_at timestamptz,
  accepted_by uuid references public.profiles (id),
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  check (role <> 'poradce' or organization_id is not null)
);
create index invitations_email_idx on public.invitations (lower(email));

-- ---------------------------------------------------------------------
-- data_requests (GDPR: export a výmaz)
-- ---------------------------------------------------------------------
create table public.data_requests (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  organization_id uuid references public.organizations (id) on delete set null,
  request_type text not null check (request_type in ('export', 'vymaz')),
  status text not null default 'prijato' check (status in ('prijato', 'zpracovava_se', 'vyrizeno', 'zamitnuto')),
  note text check (note is null or length(note) <= 2000),
  resolution_note text,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index data_requests_profile_idx on public.data_requests (profile_id, created_at desc);

-- =====================================================================
-- Funkce pro RLS (security definer → nevyvolávají rekurzi RLS)
-- =====================================================================
create or replace function private.aal2()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2';
$$;

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.aal2() and exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.is_platform_admin and p.deleted_at is null
  );
$$;

create or replace function private.is_org_member(org uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.memberships m
    where m.organization_id = org and m.profile_id = auth.uid() and m.role in ('owner', 'member')
  );
$$;

create or replace function private.is_org_owner(org uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.memberships m
    where m.organization_id = org and m.profile_id = auth.uid() and m.role = 'owner'
  );
$$;

create or replace function private.is_case_advisor(case_uuid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.aal2() and exists (
    select 1 from public.cases c where c.id = case_uuid and c.assigned_advisor_id = auth.uid()
  );
$$;

create or replace function private.can_access_case(case_uuid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.cases c
    where c.id = case_uuid
      and (
        private.is_org_member(c.organization_id)
        or (private.aal2() and c.assigned_advisor_id = auth.uid())
        or private.is_admin()
      )
  );
$$;

-- Poradce smí vidět firmu/organizaci, jen když má v ní přiřazený případ.
create or replace function private.advises_org(org uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.aal2() and exists (
    select 1 from public.cases c where c.organization_id = org and c.assigned_advisor_id = auth.uid()
  );
$$;

create or replace function private.shares_org_with(other uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.memberships me
    join public.memberships them on them.organization_id = me.organization_id
    where me.profile_id = auth.uid() and them.profile_id = other
  );
$$;

-- Firma vidí jméno a kontakt poradce svého případu; poradce vidí kontakt firmy svého případu.
create or replace function private.related_via_case(other uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.cases c
    join public.memberships m on m.organization_id = c.organization_id
    where (m.profile_id = auth.uid() and c.assigned_advisor_id = other)
       or (private.aal2() and c.assigned_advisor_id = auth.uid() and m.profile_id = other)
  );
$$;

-- =====================================================================
-- Audit
-- =====================================================================
create or replace function private.write_audit(
  p_action text,
  p_entity_type text,
  p_entity_id uuid,
  p_case_id uuid,
  p_organization_id uuid,
  p_metadata jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.audit_log (actor_id, actor_role, action, entity_type, entity_id, case_id, organization_id, metadata)
  values (
    auth.uid(),
    coalesce((select p.app_role from public.profiles p where p.id = auth.uid()), 'system'),
    p_action, p_entity_type, p_entity_id, p_case_id, p_organization_id, coalesce(p_metadata, '{}'::jsonb)
  );
end;
$$;

-- Audit změn citlivých tabulek (kdo změnil co). Čtení loguje server.
create or replace function private.audit_row_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  row_data jsonb := to_jsonb(coalesce(new, old));
  changed text[];
begin
  if tg_op = 'UPDATE' then
    select array_agg(key) into changed
    from jsonb_each(to_jsonb(new)) n
    where n.value is distinct from (to_jsonb(old) -> n.key) and n.key <> 'updated_at';
  end if;
  perform private.write_audit(
    lower(tg_table_name) || '.' || lower(tg_op),
    tg_table_name,
    (row_data ->> 'id')::uuid,
    case when tg_table_name = 'cases' then (row_data ->> 'id')::uuid else (row_data ->> 'case_id')::uuid end,
    (row_data ->> 'organization_id')::uuid,
    jsonb_build_object('changed', coalesce(to_jsonb(changed), '[]'::jsonb))
  );
  return coalesce(new, old);
end;
$$;

create trigger cases_audit after insert or update or delete on public.cases
  for each row execute function private.audit_row_change();
create trigger companies_audit after insert or update or delete on public.companies
  for each row execute function private.audit_row_change();
create trigger memberships_audit after insert or update or delete on public.memberships
  for each row execute function private.audit_row_change();
create trigger invitations_audit after insert or update on public.invitations
  for each row execute function private.audit_row_change();
create trigger data_requests_audit after insert or update on public.data_requests
  for each row execute function private.audit_row_change();

-- Klient smí zalogovat jen vlastní akci (aktér = auth.uid()) a jen ze seznamu.
create or replace function public.log_view(p_action text, p_entity_type text, p_entity_id uuid, p_case_id uuid default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Nepřihlášený uživatel';
  end if;
  if p_action not in ('case.view', 'company.view', 'document.view', 'document.download', 'export.download') then
    raise exception 'Nepovolená akce auditu: %', p_action;
  end if;
  if p_case_id is not null and not private.can_access_case(p_case_id) then
    raise exception 'Přístup odepřen';
  end if;
  perform private.write_audit(p_action, p_entity_type, p_entity_id, p_case_id,
    (select c.organization_id from public.cases c where c.id = p_case_id), '{}'::jsonb);
end;
$$;

-- =====================================================================
-- Nový uživatel → profil + role
--  * bez pozvánky = firma (vlastní klientská organizace, role owner)
--  * s pozvánkou (raw_app_meta_data.invitation_id nastavuje jen server přes admin API) = poradce/admin
-- =====================================================================
create or replace function private.apply_invitation(p_user uuid, p_email text, p_invitation uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  inv public.invitations;
begin
  select * into inv from public.invitations
  where id = p_invitation and accepted_at is null and revoked_at is null and expires_at > now()
  for update;
  if inv.id is null or lower(inv.email) <> lower(p_email) then
    raise exception 'Pozvánka je neplatná, vypršela nebo nepatří k tomuto e-mailu';
  end if;
  update public.profiles
     set app_role = inv.role,
         is_platform_admin = (inv.role = 'admin')
   where id = p_user;
  if inv.role = 'poradce' then
    insert into public.memberships (organization_id, profile_id, role)
    values (inv.organization_id, p_user, 'advisor')
    on conflict (organization_id, profile_id) do nothing;
  end if;
  update public.invitations set accepted_at = now(), accepted_by = p_user where id = inv.id;
end;
$$;

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  org_id uuid;
  invitation uuid := nullif(new.raw_app_meta_data ->> 'invitation_id', '')::uuid;
  display_name text := nullif(trim(new.raw_user_meta_data ->> 'full_name'), '');
begin
  insert into public.profiles (id, email, full_name, phone)
  values (
    new.id,
    new.email,
    display_name,
    nullif(trim(new.raw_user_meta_data ->> 'phone'), '')
  );

  if invitation is not null then
    perform private.apply_invitation(new.id, new.email, invitation);
  else
    insert into public.organizations (type, name)
    values ('client', coalesce(display_name, split_part(new.email, '@', 1)))
    returning id into org_id;
    insert into public.memberships (organization_id, profile_id, role) values (org_id, new.id, 'owner');
  end if;
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- Pozvánka může být přiřazena i dodatečně (Supabase inviteUserByEmail → update app_metadata).
create or replace function private.handle_user_invitation_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  invitation uuid := nullif(new.raw_app_meta_data ->> 'invitation_id', '')::uuid;
begin
  if invitation is not null
     and invitation is distinct from nullif(old.raw_app_meta_data ->> 'invitation_id', '')::uuid then
    -- Uživatel vytvořený pozvánkou nemá mít klientskou organizaci.
    delete from public.organizations o
     where o.type = 'client'
       and exists (select 1 from public.memberships m where m.organization_id = o.id and m.profile_id = new.id)
       and not exists (select 1 from public.companies c where c.organization_id = o.id);
    perform private.apply_invitation(new.id, new.email, invitation);
  end if;
  return new;
end;
$$;

create trigger on_auth_user_invited after update of raw_app_meta_data on auth.users
  for each row execute function private.handle_user_invitation_update();

-- =====================================================================
-- Přechody stavů případu
-- =====================================================================
create table private.case_transitions (
  from_status text not null,
  to_status text not null,
  actor text not null check (actor in ('firma', 'poradce', 'system')),
  reason_required boolean not null default false,
  primary key (from_status, to_status, actor)
);

insert into private.case_transitions (from_status, to_status, actor, reason_required) values
  ('koncept', 'sber_podkladu', 'firma', false),
  ('vysledek', 'sber_podkladu', 'firma', false),
  ('vysledek', 'predano', 'firma', false),
  ('doplneni', 'v_kontrole', 'firma', false),
  ('sber_podkladu', 'vysledek', 'system', false),
  ('sber_podkladu', 'k_posouzeni', 'system', true),
  ('k_posouzeni', 'sber_podkladu', 'poradce', false),
  ('k_posouzeni', 'uzavreno', 'poradce', true),
  ('predano', 'v_kontrole', 'poradce', false),
  ('v_kontrole', 'doplneni', 'poradce', true),
  ('v_kontrole', 'podano', 'poradce', false),
  ('v_kontrole', 'uzavreno', 'poradce', true),
  ('podano', 'schvaleno', 'poradce', false),
  ('podano', 'zamitnuto', 'poradce', true),
  ('zamitnuto', 'podano', 'poradce', false),
  ('zamitnuto', 'uzavreno', 'poradce', true),
  ('schvaleno', 'nacerpano', 'poradce', false),
  ('nacerpano', 'uzavreno', 'poradce', false);

create or replace function public.transition_case_status(p_case_id uuid, p_to_status text, p_reason text default null)
returns public.cases
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.cases;
  v_actor text;
  rule private.case_transitions;
begin
  select * into c from public.cases where id = p_case_id for update;
  if c.id is null then
    raise exception 'Případ neexistuje' using errcode = 'P0002';
  end if;

  if private.is_admin() then
    v_actor := 'admin';
  elsif private.is_case_advisor(c.id) then
    v_actor := 'poradce';
  elsif private.is_org_member(c.organization_id) then
    v_actor := 'firma';
  else
    raise exception 'Přístup odepřen' using errcode = '42501';
  end if;

  select * into rule from private.case_transitions t
  where t.from_status = c.status and t.to_status = p_to_status
    and (t.actor = v_actor or v_actor = 'admin')
  limit 1;
  if rule.to_status is null then
    raise exception 'Přechod % → % není pro roli % povolený', c.status, p_to_status, v_actor using errcode = '42501';
  end if;
  if rule.reason_required and nullif(trim(coalesce(p_reason, '')), '') is null then
    raise exception 'K tomuto přechodu je povinný důvod' using errcode = '22023';
  end if;

  update public.cases
     set status = p_to_status,
         handed_over_at = case when p_to_status = 'predano' then now() else handed_over_at end,
         closed_reason = case when p_to_status = 'uzavreno' then p_reason else closed_reason end,
         decision_reason = case when p_to_status = 'zamitnuto' then p_reason else decision_reason end
   where id = c.id
  returning * into c;

  insert into public.case_status_history (case_id, from_status, to_status, changed_by, reason)
  values (c.id, (select h.to_status from public.case_status_history h where h.case_id = c.id order by h.created_at desc limit 1), p_to_status, auth.uid(), p_reason);

  return c;
end;
$$;

-- Admin: přiřazení poradce k případu.
create or replace function public.assign_case_advisor(p_case_id uuid, p_advisor_id uuid)
returns public.cases
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.cases;
  advisory uuid;
begin
  if not private.is_admin() then
    raise exception 'Jen admin může přiřazovat poradce' using errcode = '42501';
  end if;
  select m.organization_id into advisory from public.memberships m
  join public.profiles p on p.id = m.profile_id
  where m.profile_id = p_advisor_id and m.role in ('advisor', 'advisory_manager') and p.app_role = 'poradce'
  limit 1;
  if advisory is null then
    raise exception 'Uživatel není poradce';
  end if;
  update public.cases set assigned_advisor_id = p_advisor_id, advisory_org_id = advisory
  where id = p_case_id returning * into c;
  return c;
end;
$$;

-- První stav případu se zapisuje do historie automaticky.
create or replace function private.case_initial_history()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.case_status_history (case_id, from_status, to_status, changed_by)
  values (new.id, null, new.status, auth.uid());
  return new;
end;
$$;
create trigger cases_initial_history after insert on public.cases
  for each row execute function private.case_initial_history();

-- =====================================================================
-- RLS
-- =====================================================================
alter table public.organizations enable row level security;
alter table public.profiles enable row level security;
alter table public.memberships enable row level security;
alter table public.companies enable row level security;
alter table public.cases enable row level security;
alter table public.case_status_history enable row level security;
alter table public.consent_versions enable row level security;
alter table public.consents enable row level security;
alter table public.audit_log enable row level security;
alter table public.invitations enable row level security;
alter table public.data_requests enable row level security;
alter table private.case_transitions enable row level security;

-- organizations
create policy organizations_select on public.organizations for select to authenticated
  using (private.is_org_member(id) or private.advises_org(id) or private.is_admin()
         or exists (select 1 from public.memberships m where m.organization_id = id and m.profile_id = auth.uid() and private.aal2()));
create policy organizations_update_owner on public.organizations for update to authenticated
  using (private.is_org_owner(id) or private.is_admin())
  with check (private.is_org_owner(id) or private.is_admin());
create policy organizations_insert_admin on public.organizations for insert to authenticated
  with check (private.is_admin());

-- profiles
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or private.shares_org_with(id) or private.related_via_case(id) or private.is_admin());
create policy profiles_update_self on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- memberships
create policy memberships_select on public.memberships for select to authenticated
  using (profile_id = auth.uid() or private.is_org_member(organization_id) or private.is_admin());
create policy memberships_admin_write on public.memberships for all to authenticated
  using (private.is_admin()) with check (private.is_admin());

-- companies
create policy companies_select on public.companies for select to authenticated
  using (private.is_org_member(organization_id) or private.advises_org(organization_id) or private.is_admin());
create policy companies_insert on public.companies for insert to authenticated
  with check (private.is_org_member(organization_id)
              and exists (select 1 from public.organizations o where o.id = organization_id and o.type = 'client'));
create policy companies_update on public.companies for update to authenticated
  using (private.is_org_member(organization_id) or private.is_admin())
  with check (private.is_org_member(organization_id) or private.is_admin());

-- cases
create policy cases_select on public.cases for select to authenticated
  using (private.is_org_member(organization_id)
         or (private.aal2() and assigned_advisor_id = auth.uid())
         or private.is_admin());
create policy cases_insert on public.cases for insert to authenticated
  with check (private.is_org_member(organization_id)
              and status in ('koncept', 'sber_podkladu')
              and assigned_advisor_id is null and advisory_org_id is null
              and exists (select 1 from public.companies co where co.id = company_id and co.organization_id = organization_id));
create policy cases_update on public.cases for update to authenticated
  using (private.is_org_member(organization_id) or private.is_admin())
  with check (private.is_org_member(organization_id) or private.is_admin());

-- case_status_history
create policy case_status_history_select on public.case_status_history for select to authenticated
  using (private.can_access_case(case_id));

-- consent_versions
create policy consent_versions_select_anon on public.consent_versions for select to anon
  using (published_at is not null);
create policy consent_versions_select on public.consent_versions for select to authenticated
  using (published_at is not null or private.is_admin());
create policy consent_versions_admin_write on public.consent_versions for all to authenticated
  using (private.is_admin()) with check (private.is_admin());

-- consents (zápis jen serverem)
create policy consents_select on public.consents for select to authenticated
  using (profile_id = auth.uid() or private.is_admin());

-- audit_log
create policy audit_log_select on public.audit_log for select to authenticated
  using (actor_id = auth.uid()
         or (organization_id is not null and private.is_org_member(organization_id))
         or private.is_admin());

-- invitations
create policy invitations_admin on public.invitations for all to authenticated
  using (private.is_admin()) with check (private.is_admin());

-- data_requests
create policy data_requests_select on public.data_requests for select to authenticated
  using (profile_id = auth.uid() or private.is_admin());
create policy data_requests_insert_self on public.data_requests for insert to authenticated
  with check (profile_id = auth.uid() and status = 'prijato'
              and (organization_id is null or private.is_org_member(organization_id)));
create policy data_requests_admin_update on public.data_requests for update to authenticated
  using (private.is_admin()) with check (private.is_admin());

-- =====================================================================
-- Práva (tabulková + sloupcová). Výchozí: nic.
-- =====================================================================
revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema private from public, anon, authenticated;

grant select on public.organizations, public.profiles, public.memberships, public.companies,
  public.cases, public.case_status_history, public.consent_versions, public.consents,
  public.audit_log, public.invitations, public.data_requests, public.consent_state to authenticated;
grant select on public.consent_versions to anon;

grant update (name) on public.organizations to authenticated;
grant insert (type, name) on public.organizations to authenticated;
grant update (full_name, phone) on public.profiles to authenticated;
grant insert, delete on public.memberships to authenticated;
grant insert (organization_id, ico, dic, name, legal_form, is_natural_person, tax_regime, address, nace_codes,
  founded_on, registry_data, registry_flags, registry_checked_at, authority_confirmed_at, source)
  on public.companies to authenticated;
grant update (name, dic, tax_regime, address, authority_confirmed_at) on public.companies to authenticated;
grant insert (company_id, organization_id, status, purpose_category, purpose_description, requested_amount,
  requested_term_months, calculator_input) on public.cases to authenticated;
grant update (purpose_category, purpose_description, requested_amount, requested_term_months, calculator_input)
  on public.cases to authenticated;
grant insert, update on public.consent_versions to authenticated;
grant insert, update on public.invitations to authenticated;
grant insert (profile_id, organization_id, request_type, status, note) on public.data_requests to authenticated;
grant update (status, resolution_note, resolved_at) on public.data_requests to authenticated;

-- Funkce volatelné klientem (samy kontrolují oprávnění)
revoke all on function public.transition_case_status(uuid, text, text) from public, anon;
revoke all on function public.assign_case_advisor(uuid, uuid) from public, anon;
revoke all on function public.log_view(text, text, uuid, uuid) from public, anon;
grant execute on function public.transition_case_status(uuid, text, text) to authenticated;
grant execute on function public.assign_case_advisor(uuid, uuid) to authenticated;
grant execute on function public.log_view(text, text, uuid, uuid) to authenticated;
grant execute on function private.aal2(), private.is_admin(), private.is_org_member(uuid), private.is_org_owner(uuid),
  private.is_case_advisor(uuid), private.can_access_case(uuid), private.advises_org(uuid),
  private.shares_org_with(uuid), private.related_via_case(uuid) to authenticated;
