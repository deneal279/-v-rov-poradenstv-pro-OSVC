-- =====================================================================
-- Fáze 9: texty balíčku, ESG dotazník, verze balíčků, notifikace
-- =====================================================================

-- Texty do balíčku: návrh (AI nebo šablona) → úprava uživatelem.
create table public.package_texts (
  case_id uuid primary key references public.cases (id) on delete cascade,
  company_summary text not null check (length(company_summary) <= 3000),
  purpose_text text not null check (length(purpose_text) <= 3000),
  draft_source text not null check (draft_source in ('ai', 'sablona')),
  draft_company_summary text not null,
  draft_purpose_text text not null,
  edited_by uuid references public.profiles (id) on delete set null,
  edited_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger package_texts_updated_at before update on public.package_texts
  for each row execute function private.set_updated_at();
create trigger package_texts_audit after update on public.package_texts
  for each row execute function private.audit_row_change();

create or replace function private.package_texts_edit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.company_summary is distinct from old.company_summary or new.purpose_text is distinct from old.purpose_text then
    new.edited_by = auth.uid();
    new.edited_at = now();
  end if;
  return new;
end;
$$;
create trigger package_texts_edit before update on public.package_texts
  for each row execute function private.package_texts_edit();

-- ESG dotazník (odpovědi + předvyplnění z dat).
create table public.esg_answers (
  case_id uuid primary key references public.cases (id) on delete cascade,
  questionnaire_version text not null,
  answers jsonb not null default '{}'::jsonb,
  prefilled jsonb not null default '{}'::jsonb,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger esg_answers_updated_at before update on public.esg_answers
  for each row execute function private.set_updated_at();
create trigger esg_answers_audit after update on public.esg_answers
  for each row execute function private.audit_row_change();

-- Vygenerované balíčky – každé vygenerování je nová verze, nic se nepřepisuje.
create table public.generated_packages (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases (id) on delete cascade,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  version int not null,
  storage_path text not null unique,
  size_bytes bigint not null,
  sha256 text not null,
  page_count int not null,
  analysis_id uuid references public.analyses (id) on delete set null,
  contents jsonb not null default '{}'::jsonb,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (case_id, version)
);
create trigger generated_packages_audit after insert on public.generated_packages
  for each row execute function private.audit_row_change();
create trigger generated_packages_append_only before update on public.generated_packages
  for each row execute function private.forbid_change();

-- Notifikace (v aplikaci + e-mail). Vznikají triggerem při změně stavu případu.
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  case_id uuid references public.cases (id) on delete cascade,
  kind text not null check (kind in ('case_status')),
  payload jsonb not null default '{}'::jsonb,
  email_status text not null default 'ceka' check (email_status in ('ceka', 'odeslano', 'chyba', 'neposilat')),
  email_sent_at timestamptz,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_profile_idx on public.notifications (profile_id, created_at desc);
create index notifications_email_idx on public.notifications (email_status, created_at) where email_status = 'ceka';

create or replace function private.notify_case_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Jen stavy od předání poradci dál (dřívější kroky dělá firma sama v aplikaci).
  if new.to_status not in ('predano', 'v_kontrole', 'doplneni', 'podano', 'schvaleno', 'zamitnuto', 'nacerpano', 'uzavreno') then
    return new;
  end if;
  -- Firmě (všem členům organizace).
  insert into public.notifications (profile_id, case_id, kind, payload)
  select m.profile_id, new.case_id, 'case_status',
         jsonb_build_object('from', new.from_status, 'to', new.to_status, 'reason', new.reason, 'by_self', m.profile_id = new.changed_by)
    from public.cases c
    join public.memberships m on m.organization_id = c.organization_id
    join public.profiles p on p.id = m.profile_id and p.deleted_at is null
   where c.id = new.case_id;
  -- Přiřazenému poradci při předání případu.
  insert into public.notifications (profile_id, case_id, kind, payload)
  select c.assigned_advisor_id, new.case_id, 'case_status', jsonb_build_object('from', new.from_status, 'to', new.to_status, 'advisor', true)
    from public.cases c
   where c.id = new.case_id and c.assigned_advisor_id is not null and new.to_status = 'predano'
     and c.assigned_advisor_id is distinct from new.changed_by;
  return new;
end;
$$;
create trigger case_status_history_notify after insert on public.case_status_history
  for each row execute function private.notify_case_status();

alter table public.ai_usage drop constraint ai_usage_operation_check;
alter table public.ai_usage add constraint ai_usage_operation_check check (operation in ('classify', 'extract', 'explain', 'draft'));

-- ---------------------------------------------------------------- RLS
alter table public.package_texts enable row level security;
alter table public.esg_answers enable row level security;
alter table public.generated_packages enable row level security;
alter table public.notifications enable row level security;

create policy package_texts_select on public.package_texts for select to authenticated
  using (private.can_access_case(case_id));
create policy package_texts_update on public.package_texts for update to authenticated
  using (private.case_editable_by_firm(case_id)) with check (private.case_editable_by_firm(case_id));

create policy esg_answers_select on public.esg_answers for select to authenticated
  using (private.can_access_case(case_id));
create policy esg_answers_update on public.esg_answers for update to authenticated
  using (private.case_editable_by_firm(case_id)) with check (private.case_editable_by_firm(case_id));

create policy generated_packages_select on public.generated_packages for select to authenticated
  using (private.can_access_case(case_id));

create policy notifications_select on public.notifications for select to authenticated
  using (profile_id = auth.uid());
create policy notifications_update on public.notifications for update to authenticated
  using (profile_id = auth.uid()) with check (profile_id = auth.uid());

grant select on public.package_texts, public.esg_answers, public.generated_packages, public.notifications to authenticated;
grant update (company_summary, purpose_text) on public.package_texts to authenticated;
grant update (answers, completed_at) on public.esg_answers to authenticated;
grant update (read_at) on public.notifications to authenticated;
