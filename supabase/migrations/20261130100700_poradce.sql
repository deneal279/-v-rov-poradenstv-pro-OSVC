-- =====================================================================
-- Fáze 10: aplikace poradce – týmy, poznámky, úkoly, rozhodnutí o spotřebitelském účelu,
-- matice poskytovatelů, evidence obchodu, notifikace, audit zobrazení
-- =====================================================================

-- ---------------------------------------------------------------- týmy (příprava na více poradců)
create table public.advisor_teams (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (length(name) between 1 and 120),
  created_at timestamptz not null default now()
);
create table public.advisor_team_members (
  team_id uuid not null references public.advisor_teams (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  role text not null default 'clen' check (role in ('clen', 'vedouci')),
  created_at timestamptz not null default now(),
  primary key (team_id, profile_id)
);
alter table public.cases add column team_id uuid references public.advisor_teams (id) on delete set null;
create index cases_team_idx on public.cases (team_id);

-- Vedoucí týmu (s 2FA) vidí a smí spravovat případy svého týmu.
create or replace function private.is_case_team_lead(case_uuid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.aal2() and exists (
    select 1 from public.cases c
    join public.advisor_team_members m on m.team_id = c.team_id and m.profile_id = auth.uid() and m.role = 'vedouci'
    where c.id = case_uuid
  );
$$;

create or replace function private.is_case_advisor(case_uuid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.aal2() and (
    exists (select 1 from public.cases c where c.id = case_uuid and c.assigned_advisor_id = auth.uid())
    or private.is_case_team_lead(case_uuid)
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
        or private.is_case_team_lead(c.id)
        or private.is_admin()
      )
  );
$$;

drop policy cases_select on public.cases;
create policy cases_select on public.cases for select to authenticated
  using (private.is_org_member(organization_id)
         or (private.aal2() and assigned_advisor_id = auth.uid())
         or private.is_case_team_lead(id)
         or private.is_admin());

-- Poradce smí upravit jen pracovní sloupce svého případu (stav mění jen funkce transition_case_status).
create policy cases_update_advisor on public.cases for update to authenticated
  using (private.is_case_advisor(id)) with check (private.is_case_advisor(id));
grant update (team_id) on public.cases to authenticated;

grant execute on function private.is_case_team_lead(uuid) to authenticated;

-- ---------------------------------------------------------------- poznámky a úkoly (interní, firma je nevidí)
create table public.advisor_notes (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases (id) on delete cascade,
  author_id uuid references public.profiles (id) on delete set null,
  body text not null check (length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index advisor_notes_case_idx on public.advisor_notes (case_id, created_at desc);
create trigger advisor_notes_audit after insert or update or delete on public.advisor_notes
  for each row execute function private.audit_row_change();

create table public.case_tasks (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases (id) on delete cascade,
  title text not null check (length(title) between 1 and 300),
  due_on date,
  assignee_id uuid references public.profiles (id) on delete set null,
  created_by uuid references public.profiles (id) on delete set null,
  done_at timestamptz,
  done_by uuid references public.profiles (id) on delete set null,
  reminder_sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index case_tasks_case_idx on public.case_tasks (case_id, due_on);
create index case_tasks_due_idx on public.case_tasks (due_on) where done_at is null;
create trigger case_tasks_updated_at before update on public.case_tasks
  for each row execute function private.set_updated_at();
create trigger case_tasks_audit after insert or update or delete on public.case_tasks
  for each row execute function private.audit_row_change();

-- ---------------------------------------------------------------- rozhodnutí o spotřebitelském účelu
create table public.consumer_purpose_decisions (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases (id) on delete cascade,
  decision text not null check (decision in ('podnikatelsky', 'spotrebitelsky')),
  reason text not null check (length(reason) between 10 and 2000),
  decided_by uuid not null references public.profiles (id),
  decided_at timestamptz not null default now()
);
create trigger consumer_purpose_decisions_append_only before update or delete on public.consumer_purpose_decisions
  for each row execute function private.forbid_change();
create trigger consumer_purpose_decisions_audit after insert on public.consumer_purpose_decisions
  for each row execute function private.audit_row_change();

-- ---------------------------------------------------------------- matice poskytovatelů (admin)
create table public.bank_providers (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(name) between 1 and 120),
  kind text not null check (kind in ('banka', 'leasing', 'faktoring', 'nebankovni')),
  active boolean not null default true,
  products text[] not null default '{}',
  purposes text[] not null default '{}',
  min_amount numeric(14, 2),
  max_amount numeric(14, 2),
  max_term_months int,
  min_history_months int,
  min_score int check (min_score is null or min_score between 0 and 100),
  allows_osvc boolean not null default true,
  required_docs text[] not null default '{}',
  notes text check (notes is null or length(notes) <= 4000),
  updated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger bank_providers_updated_at before update on public.bank_providers
  for each row execute function private.set_updated_at();
create trigger bank_providers_audit after insert or update or delete on public.bank_providers
  for each row execute function private.audit_row_change();

-- ---------------------------------------------------------------- evidence obchodu
create table public.deals (
  case_id uuid primary key references public.cases (id) on delete cascade,
  provider_id uuid references public.bank_providers (id) on delete set null,
  product text,
  amount numeric(14, 2) check (amount is null or amount > 0),
  term_months int check (term_months is null or term_months between 1 and 480),
  drawn_on date,
  commission_amount numeric(14, 2) check (commission_amount is null or commission_amount >= 0),
  commission_note text check (commission_note is null or length(commission_note) <= 1000),
  updated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger deals_updated_at before update on public.deals
  for each row execute function private.set_updated_at();
create trigger deals_audit after insert or update on public.deals
  for each row execute function private.audit_row_change();

-- audit_row_change čte row.id – deals má klíč case_id; zapíšeme vlastní audit.
drop trigger deals_audit on public.deals;
create or replace function private.audit_deal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.write_audit('deals.' || lower(tg_op), 'deals', new.case_id, new.case_id, null, '{}'::jsonb);
  return new;
end;
$$;
create trigger deals_audit after insert or update on public.deals
  for each row execute function private.audit_deal();

-- ---------------------------------------------------------------- notifikace pro poradce
alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('case_status', 'novy_pripad', 'dokument_doplnen', 'termin_ukolu'));

create or replace function private.notify_case_assigned()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.assigned_advisor_id is not null and new.assigned_advisor_id is distinct from old.assigned_advisor_id then
    insert into public.notifications (profile_id, case_id, kind, payload)
    values (new.assigned_advisor_id, new.id, 'novy_pripad', jsonb_build_object('status', new.status));
  end if;
  return new;
end;
$$;
create trigger cases_notify_assigned after update of assigned_advisor_id on public.cases
  for each row execute function private.notify_case_assigned();

-- Klient doplnil dokument k případu, který už má poradce.
create or replace function private.notify_document_added()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications (profile_id, case_id, kind, payload)
  select c.assigned_advisor_id, new.case_id, 'dokument_doplnen',
         jsonb_build_object('document_id', new.id, 'filename', new.original_filename)
    from public.cases c
   where c.id = new.case_id and c.assigned_advisor_id is not null
     and c.status in ('predano', 'v_kontrole', 'doplneni', 'podano');
  return new;
end;
$$;
create trigger documents_notify_advisor after insert on public.documents
  for each row execute function private.notify_document_added();

-- Firma v doplnění smí nahrávat (doplnění podkladů po výzvě poradce) – už platí přes case_editable_by_firm.

-- ---------------------------------------------------------------- RLS
alter table public.advisor_teams enable row level security;
alter table public.advisor_team_members enable row level security;
alter table public.advisor_notes enable row level security;
alter table public.case_tasks enable row level security;
alter table public.consumer_purpose_decisions enable row level security;
alter table public.bank_providers enable row level security;
alter table public.deals enable row level security;

create or replace function private.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.aal2() and exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.app_role in ('poradce', 'admin') and p.deleted_at is null
  );
$$;
grant execute on function private.is_staff() to authenticated;

create policy advisor_teams_select on public.advisor_teams for select to authenticated using (private.is_staff());
create policy advisor_teams_admin on public.advisor_teams for all to authenticated using (private.is_admin()) with check (private.is_admin());
create policy advisor_team_members_select on public.advisor_team_members for select to authenticated using (private.is_staff());
create policy advisor_team_members_admin on public.advisor_team_members for all to authenticated using (private.is_admin()) with check (private.is_admin());

create policy advisor_notes_select on public.advisor_notes for select to authenticated
  using (private.is_case_advisor(case_id) or private.is_admin());
create policy advisor_notes_insert on public.advisor_notes for insert to authenticated
  with check ((private.is_case_advisor(case_id) or private.is_admin()) and author_id = auth.uid());

create policy case_tasks_select on public.case_tasks for select to authenticated
  using (private.is_case_advisor(case_id) or private.is_admin());
create policy case_tasks_insert on public.case_tasks for insert to authenticated
  with check ((private.is_case_advisor(case_id) or private.is_admin()) and created_by = auth.uid());
create policy case_tasks_update on public.case_tasks for update to authenticated
  using (private.is_case_advisor(case_id) or private.is_admin())
  with check (private.is_case_advisor(case_id) or private.is_admin());

create policy consumer_purpose_decisions_select on public.consumer_purpose_decisions for select to authenticated
  using (private.can_access_case(case_id));
create policy consumer_purpose_decisions_insert on public.consumer_purpose_decisions for insert to authenticated
  with check (private.is_case_advisor(case_id) and decided_by = auth.uid());

create policy bank_providers_select on public.bank_providers for select to authenticated using (private.is_staff());
create policy bank_providers_admin on public.bank_providers for all to authenticated using (private.is_admin()) with check (private.is_admin());

create policy deals_select on public.deals for select to authenticated
  using (private.is_case_advisor(case_id) or private.is_admin());
create policy deals_insert on public.deals for insert to authenticated
  with check (private.is_case_advisor(case_id) or private.is_admin());
create policy deals_update on public.deals for update to authenticated
  using (private.is_case_advisor(case_id) or private.is_admin())
  with check (private.is_case_advisor(case_id) or private.is_admin());

grant select on public.advisor_teams, public.advisor_team_members, public.advisor_notes, public.case_tasks,
  public.consumer_purpose_decisions, public.bank_providers, public.deals to authenticated;
grant insert, update, delete on public.advisor_teams, public.advisor_team_members, public.bank_providers to authenticated;
grant insert (case_id, author_id, body) on public.advisor_notes to authenticated;
grant insert (case_id, title, due_on, assignee_id, created_by) on public.case_tasks to authenticated;
grant update (title, due_on, assignee_id, done_at, done_by) on public.case_tasks to authenticated;
grant insert (case_id, decision, reason, decided_by) on public.consumer_purpose_decisions to authenticated;
grant insert (case_id, provider_id, product, amount, term_months, drawn_on, commission_amount, commission_note, updated_by),
  update (provider_id, product, amount, term_months, drawn_on, commission_amount, commission_note, updated_by) on public.deals to authenticated;
