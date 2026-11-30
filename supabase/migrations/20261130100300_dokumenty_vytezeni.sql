-- =====================================================================
-- Fáze 6–7: dokumenty, vytěžené hodnoty, checklist, fronta úloh, náklady AI
-- RLS na každé tabulce. Soubory jsou v privátním úložišti (bucket "documents").
-- =====================================================================

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases (id) on delete cascade,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  uploaded_by uuid references public.profiles (id) on delete set null,
  doc_type text not null default 'ostatni' check (doc_type in (
    'danove_priznani', 'rozvaha', 'vysledovka', 'vypis_z_uctu', 'prehled_uveru', 'nabidka_faktura', 'ostatni')),
  doc_type_source text not null default 'ai' check (doc_type_source in ('ai', 'user')),
  ai_doc_type text,
  ai_type_confidence numeric(4, 3),
  period_label text,
  storage_path text not null unique,
  original_filename text not null check (length(original_filename) <= 255),
  mime_type text not null check (mime_type in (
    'application/pdf', 'image/jpeg', 'image/png', 'text/csv',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')),
  size_bytes bigint not null check (size_bytes > 0),
  sha256 text not null,
  page_count int,
  status text not null default 'nahrano' check (status in (
    'nahrano', 'zpracovava_se', 'ke_kontrole', 'zkontrolovano', 'nelze_precist', 'chyba')),
  status_detail text,
  suspicious_content boolean not null default false,
  checklist_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index documents_case_idx on public.documents (case_id, created_at);
create index documents_case_sha_idx on public.documents (case_id, sha256);
create trigger documents_updated_at before update on public.documents
  for each row execute function private.set_updated_at();

-- Vytěžené hodnoty. Do výpočtu jde JEN potvrzená nebo opravená hodnota.
create table public.extracted_values (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases (id) on delete cascade,
  document_id uuid not null references public.documents (id) on delete cascade,
  field_key text not null,
  label text not null,
  unit text not null default 'CZK' check (unit in ('CZK', 'pocet', 'procento', 'text', 'datum')),
  period_label text,
  value_numeric numeric(16, 2),
  value_text text,
  ai_value_numeric numeric(16, 2),
  ai_value_text text,
  source_page int,
  source_quote text check (source_quote is null or length(source_quote) <= 500),
  confidence numeric(4, 3) check (confidence is null or (confidence >= 0 and confidence <= 1)),
  status text not null default 'navrh' check (status in ('navrh', 'potvrzeno', 'opraveno', 'nenalezeno')),
  decided_by uuid references public.profiles (id) on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (document_id, field_key)
);
create index extracted_values_case_idx on public.extracted_values (case_id, field_key);
create trigger extracted_values_updated_at before update on public.extracted_values
  for each row execute function private.set_updated_at();

-- Při potvrzení/opravě: kdo a kdy; AI hodnota zůstává pro audit.
create or replace function private.extracted_value_decision()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status in ('potvrzeno', 'opraveno') and (old.status is distinct from new.status or old.value_numeric is distinct from new.value_numeric or old.value_text is distinct from new.value_text) then
    new.decided_by = auth.uid();
    new.decided_at = now();
  end if;
  if new.status = 'potvrzeno' and (new.value_numeric is distinct from old.ai_value_numeric or new.value_text is distinct from old.ai_value_text) then
    new.status = 'opraveno';
  end if;
  return new;
end;
$$;
create trigger extracted_values_decision before update on public.extracted_values
  for each row execute function private.extracted_value_decision();

-- Pohled pro výpočty: jen hodnoty potvrzené uživatelem.
create view public.confirmed_values with (security_invoker = true) as
select case_id, document_id, field_key, period_label, value_numeric, value_text, status, decided_by, decided_at
from public.extracted_values
where status in ('potvrzeno', 'opraveno');

-- Checklist požadovaných dokumentů pro případ.
create table public.checklist_items (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases (id) on delete cascade,
  code text not null,
  doc_type text not null,
  title text not null,
  help text not null,
  required boolean not null default true,
  status text not null default 'chybi' check (status in ('chybi', 'nahrano', 'nepotrebuji')),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (case_id, code)
);
create trigger checklist_items_updated_at before update on public.checklist_items
  for each row execute function private.set_updated_at();

-- Fronta úloh na pozadí (vytěžení dokumentů).
create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  job_type text not null check (job_type in ('extract_document')),
  case_id uuid references public.cases (id) on delete cascade,
  document_id uuid references public.documents (id) on delete cascade,
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'ceka' check (status in ('ceka', 'bezi', 'hotovo', 'chyba', 'vzdano')),
  attempts int not null default 0,
  max_attempts int not null default 3,
  run_after timestamptz not null default now(),
  locked_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index jobs_pending_idx on public.jobs (status, run_after);
create trigger jobs_updated_at before update on public.jobs
  for each row execute function private.set_updated_at();

-- Náklady na AI po případech (interní – firma je nevidí).
create table public.ai_usage (
  id bigint generated always as identity primary key,
  case_id uuid references public.cases (id) on delete set null,
  document_id uuid references public.documents (id) on delete set null,
  job_id uuid references public.jobs (id) on delete set null,
  operation text not null check (operation in ('classify', 'extract')),
  model text not null,
  input_tokens int not null default 0,
  output_tokens int not null default 0,
  cache_creation_input_tokens int not null default 0,
  cache_read_input_tokens int not null default 0,
  cost_usd numeric(12, 6),
  outcome text not null check (outcome in ('ok', 'invalid_output', 'refusal', 'error')),
  created_at timestamptz not null default now()
);
create index ai_usage_case_idx on public.ai_usage (case_id, created_at);

-- Audit změn (zobrazení/stažení loguje server).
create trigger documents_audit after insert or update or delete on public.documents
  for each row execute function private.audit_row_change();
create trigger extracted_values_audit after update on public.extracted_values
  for each row execute function private.audit_row_change();

-- Upravitelné jen do předání poradci (firma), případně přiřazeným poradcem.
create or replace function private.case_editable_by_firm(case_uuid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.cases c
    where c.id = case_uuid and private.is_org_member(c.organization_id)
      and c.status in ('koncept', 'sber_podkladu', 'vysledek', 'doplneni')
  );
$$;
grant execute on function private.case_editable_by_firm(uuid) to authenticated;

-- ---------------------------------------------------------------- RLS
alter table public.documents enable row level security;
alter table public.extracted_values enable row level security;
alter table public.checklist_items enable row level security;
alter table public.jobs enable row level security;
alter table public.ai_usage enable row level security;

create policy documents_select on public.documents for select to authenticated
  using (private.can_access_case(case_id));
create policy documents_insert on public.documents for insert to authenticated
  with check (private.case_editable_by_firm(case_id) and uploaded_by = auth.uid()
              and organization_id = (select c.organization_id from public.cases c where c.id = case_id));
create policy documents_update on public.documents for update to authenticated
  using (private.case_editable_by_firm(case_id) or private.is_case_advisor(case_id))
  with check (private.case_editable_by_firm(case_id) or private.is_case_advisor(case_id));
create policy documents_delete on public.documents for delete to authenticated
  using (private.case_editable_by_firm(case_id));

create policy extracted_values_select on public.extracted_values for select to authenticated
  using (private.can_access_case(case_id));
create policy extracted_values_update on public.extracted_values for update to authenticated
  using (private.case_editable_by_firm(case_id) or private.is_case_advisor(case_id))
  with check (private.case_editable_by_firm(case_id) or private.is_case_advisor(case_id));

create policy checklist_items_select on public.checklist_items for select to authenticated
  using (private.can_access_case(case_id));
create policy checklist_items_update on public.checklist_items for update to authenticated
  using (private.case_editable_by_firm(case_id) and not required)
  with check (private.case_editable_by_firm(case_id) and not required);

create policy jobs_select on public.jobs for select to authenticated
  using (case_id is not null and private.can_access_case(case_id));

create policy ai_usage_select on public.ai_usage for select to authenticated
  using (private.is_admin() or (case_id is not null and private.is_case_advisor(case_id)));

-- Práva: klient smí jen nahrát (insert), změnit typ, smazat; hodnoty jen potvrdit/opravit.
grant select on public.documents, public.extracted_values, public.checklist_items, public.jobs,
  public.ai_usage, public.confirmed_values to authenticated;
grant insert (case_id, organization_id, uploaded_by, doc_type, doc_type_source, storage_path, original_filename,
  mime_type, size_bytes, sha256, checklist_code) on public.documents to authenticated;
grant update (doc_type, doc_type_source) on public.documents to authenticated;
grant delete on public.documents to authenticated;
grant update (status, value_numeric, value_text) on public.extracted_values to authenticated;
grant update (status) on public.checklist_items to authenticated;
