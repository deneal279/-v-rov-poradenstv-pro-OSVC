-- =====================================================================
-- Fáze 11: bezpečnostní audit – opravy v databázi
-- =====================================================================

-- [SEC-11] log_view: bez případu šlo zapsat do auditu záznam o libovolném objektu.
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
  if p_action = 'export.download' then
    if p_entity_id is distinct from auth.uid() then
      raise exception 'Přístup odepřen';
    end if;
  elsif p_case_id is null or not private.can_access_case(p_case_id) then
    raise exception 'Přístup odepřen';
  end if;
  perform private.write_audit(p_action, p_entity_type, p_entity_id, p_case_id,
    (select c.organization_id from public.cases c where c.id = p_case_id), '{}'::jsonb);
end;
$$;
revoke all on function public.log_view(text, text, uuid, uuid) from public, anon;
grant execute on function public.log_view(text, text, uuid, uuid) to authenticated;

-- Funkce v public: výchozí EXECUTE pro PUBLIC odebrat (přímé volání přes API jen tam, kde má smysl).
revoke execute on function public.transition_case_status(uuid, text, text) from public, anon;
revoke execute on function public.assign_case_advisor(uuid, uuid) from public, anon;

-- [SEC-12] Retence: technická data se mažou automaticky (volá cron). Lhůty [DOPLNIT právníkem/DPO].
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
  -- audit_log a souhlasy jsou append-only a mažou se jen s výmazem uživatele/případu – lhůty [DOPLNIT právníkem/DPO].
  return r;
end;
$$;
revoke all on function private.purge_expired() from public;

-- [SEC-07] Rozpočet AI na případ (počet volání a cena za 24 h) – čte server před každým voláním.
create or replace function private.ai_usage_last_day(p_case uuid)
returns table (calls int, cost numeric)
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::int, coalesce(sum(cost_usd), 0) from public.ai_usage
   where case_id = p_case and created_at > now() - interval '24 hours';
$$;
revoke all on function private.ai_usage_last_day(uuid) from public;

-- [SEC-13] Funkce ve schématu private: nikdo kromě vlastníka je nespouští, jen pomocné funkce politik RLS
-- potřebuje role authenticated (politiky se vyhodnocují s jejími právy). Druhá vrstva vedle chybějícího USAGE pro anon.
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'private' loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.sig);
  end loop;
end;
$$;
grant execute on function private.aal2(), private.advises_org(uuid), private.can_access_case(uuid), private.case_editable_by_firm(uuid),
  private.is_admin(), private.is_case_advisor(uuid), private.is_case_team_lead(uuid), private.is_org_member(uuid), private.is_org_owner(uuid),
  private.is_staff(), private.related_via_case(uuid), private.shares_org_with(uuid) to authenticated;
alter default privileges in schema private revoke execute on functions from public;

-- [SEC-14] Poradce/admin bez 2FA nevidí ani vlastní upozornění (obsahují názvy firem a souborů).
drop policy notifications_select on public.notifications;
create policy notifications_select on public.notifications for select to authenticated
  using (profile_id = auth.uid() and (private.aal2() or not exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.app_role in ('poradce', 'admin'))));
drop policy notifications_update on public.notifications;
create policy notifications_update on public.notifications for update to authenticated
  using (profile_id = auth.uid()) with check (profile_id = auth.uid());

-- [SEC-26] Audit: člen firmy viděl IP adresy poradců, adminů a kolegů. Sloupec ip čte jen server (vlastní IP vydá export „Moje data“).
revoke select on public.audit_log from authenticated;
grant select (id, actor_id, actor_role, action, entity_type, entity_id, case_id, organization_id, metadata, created_at)
  on public.audit_log to authenticated;
