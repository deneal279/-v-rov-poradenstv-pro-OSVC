-- Fáze: profil firmy z registrů (ARES, ISIR, registr DPH, sbírka listin)

-- Opravy údajů z registru uživatelem. Původní data zůstávají v registry_data.
alter table public.companies
  add column profile_overrides jsonb not null default '{}'::jsonb;
grant update (profile_overrides) on public.companies to authenticated;
grant insert (profile_overrides) on public.companies to authenticated;

-- Cache odpovědí registrů (24 h, chyby krátce). Jen server.
create table private.registry_cache (
  source text not null,
  cache_key text not null,
  status text not null check (status in ('ok', 'not_found', 'unavailable')),
  payload jsonb,
  fetched_at timestamptz not null default now(),
  expires_at timestamptz not null,
  primary key (source, cache_key)
);
alter table private.registry_cache enable row level security;

-- Jednoduchý rate limiting (pevné okno). Jen server.
create table private.rate_limits (
  bucket text not null,
  window_start timestamptz not null,
  hits int not null default 0,
  primary key (bucket, window_start)
);
alter table private.rate_limits enable row level security;

-- Atomicky započítá požadavek a vrátí, zda se vešel do limitu.
create or replace function private.rate_limit_hit(p_bucket text, p_limit int, p_window interval)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  w timestamptz := to_timestamp(floor(extract(epoch from now()) / extract(epoch from p_window)) * extract(epoch from p_window));
  n int;
begin
  insert into private.rate_limits (bucket, window_start, hits) values (p_bucket, w, 1)
  on conflict (bucket, window_start) do update set hits = private.rate_limits.hits + 1
  returning hits into n;
  delete from private.rate_limits where window_start < now() - interval '2 days';
  return n <= p_limit;
end;
$$;
