-- =====================================================================
-- JEN DEMO REŽIM (PGlite). Napodobuje služby, které na produkci zajišťuje Supabase Auth
-- a e-mailová služba: magic linky, TOTP faktory, odeslané e-maily.
-- =====================================================================
create schema if not exists demo_auth;

create table demo_auth.magic_links (
  token_hash text primary key,
  email text not null,
  redirect_to text not null default '/firma',
  expires_at timestamptz not null default now() + interval '1 hour',
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create table demo_auth.mfa_factors (
  user_id uuid primary key references auth.users (id) on delete cascade,
  secret text not null,
  verified_at timestamptz,
  -- Poslední použitý časový krok TOTP – stejný kód nejde použít dvakrát (SEC-25).
  last_step bigint,
  created_at timestamptz not null default now()
);

create table demo_auth.outbox (
  id uuid primary key default gen_random_uuid(),
  to_email text not null,
  subject text not null,
  body text not null,
  link text,
  created_at timestamptz not null default now()
);
