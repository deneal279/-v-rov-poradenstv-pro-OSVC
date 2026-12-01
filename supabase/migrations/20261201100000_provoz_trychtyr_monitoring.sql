-- =====================================================================
-- Fáze 12: měření trychtýře (cookieless, bez osobních údajů) a monitoring služeb
-- =====================================================================

-- Kroky trychtýře. Anonymní kroky (kalkulačka, registrace) bez identifikátoru; ostatní s ID případu
-- (pseudonym – jen pro odstranění duplicit). Žádné e-maily, IČO, IP ani cookies.
create table public.funnel_events (
  id bigint generated always as identity primary key,
  event text not null check (event in (
    'calculator_completed', 'signup', 'ico_entered', 'documents_uploaded',
    'analysis_viewed', 'package_generated', 'handed_to_advisor')),
  case_id uuid references public.cases (id) on delete set null,
  created_at timestamptz not null default now()
);
create index funnel_events_event_time_idx on public.funnel_events (event, created_at);
-- Každý krok jednou za případ.
create unique index funnel_events_case_once on public.funnel_events (event, case_id) where case_id is not null;

-- Volání externích služeb (registry, AI, e-mail) – jen výsledek a doba, žádný obsah.
create table public.service_events (
  id bigint generated always as identity primary key,
  source text not null check (source in ('ares', 'ares_vr', 'isir', 'dph', 'ai', 'email')),
  outcome text not null check (outcome in ('ok', 'error')),
  reason text check (reason is null or length(reason) <= 60),
  duration_ms int,
  created_at timestamptz not null default now()
);
create index service_events_source_time_idx on public.service_events (source, created_at);

alter table public.funnel_events enable row level security;
alter table public.service_events enable row level security;
create policy funnel_events_admin on public.funnel_events for select to authenticated using (private.is_admin());
create policy service_events_admin on public.service_events for select to authenticated using (private.is_admin());
grant select on public.funnel_events, public.service_events to authenticated;

-- Retence: události trychtýře 400 dní, záznamy služeb 30 dní.
create or replace function private.purge_expired()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  r jsonb := '{}'::jsonb;
  n int;
begin
  delete from private.rate_limits where window_start < now() - interval '2 days';
  get diagnostics n = row_count; r := r || jsonb_build_object('rate_limits', n);
  delete from private.registry_cache where expires_at < now() - interval '1 day';
  get diagnostics n = row_count; r := r || jsonb_build_object('registry_cache', n);
  delete from private.pending_registrations where created_at < now() - interval '7 days';
  get diagnostics n = row_count; r := r || jsonb_build_object('pending_registrations', n);
  delete from public.notifications where created_at < now() - interval '180 days';
  get diagnostics n = row_count; r := r || jsonb_build_object('notifications', n);
  delete from public.jobs where status in ('hotovo', 'vzdano') and updated_at < now() - interval '30 days';
  get diagnostics n = row_count; r := r || jsonb_build_object('jobs', n);
  delete from public.invitations where expires_at < now() - interval '30 days' and accepted_at is null;
  get diagnostics n = row_count; r := r || jsonb_build_object('invitations', n);
  delete from public.funnel_events where created_at < now() - interval '400 days';
  get diagnostics n = row_count; r := r || jsonb_build_object('funnel_events', n);
  delete from public.service_events where created_at < now() - interval '30 days';
  get diagnostics n = row_count; r := r || jsonb_build_object('service_events', n);
  return r;
end;
$$;
revoke all on function private.purge_expired() from public, anon, authenticated;
