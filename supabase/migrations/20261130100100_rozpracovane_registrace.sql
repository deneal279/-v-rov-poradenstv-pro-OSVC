-- Rozpracovaná registrace: souhlasy udělené ve formuláři (s IP a časem odeslání)
-- se zapíšou do public.consents, až uživatel potvrdí e-mail (magic link).
-- Jen pro server (schéma private není vystavené přes API).

create table private.pending_registrations (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  full_name text,
  phone text,
  consents jsonb not null default '[]'::jsonb, -- [{ "version_id": uuid, "granted": bool }]
  ip inet,
  user_agent text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '24 hours'
);
create index pending_registrations_email_idx on private.pending_registrations (lower(email), created_at desc);
alter table private.pending_registrations enable row level security;
-- Žádné politiky: přístup má jen vlastník (server).

-- Role do JWT (app_metadata.app_role), ať ji proxy zná bez dotazu do DB.
-- Zdroj pravdy zůstává public.profiles + RLS.
create or replace function private.sync_app_role_claim()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.app_role is distinct from coalesce(old.app_role, '') then
    update auth.users
       set raw_app_meta_data = raw_app_meta_data || jsonb_build_object('app_role', new.app_role)
     where id = new.id;
  end if;
  return new;
end;
$$;

create trigger profiles_sync_app_role after insert or update of app_role on public.profiles
  for each row execute function private.sync_app_role_claim();
