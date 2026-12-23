-- WAGO Origins foundation (additive only; creates a new schema, touches nothing else).
-- Run by hand in the Supabase SQL editor. Safe to re-run (IF NOT EXISTS everywhere).
-- After running: Supabase > Settings > API > "Exposed schemas" must include `wago`
-- so the service-role key can reach it through the REST API.
-- No foreign keys to any Proof of Grass table, on purpose: this schema must be movable to its own project.

create schema if not exists wago;

-- One row per WAGO Origins NFT, keyed by mint address. Created the first time a verified holder claims it.
create table if not exists wago.characters (
  mint            text primary key,
  number          integer not null unique check (number between 1 and 9999),
  name            text,
  image_url       text,
  owner_wallet    text not null,
  owner_checked_at timestamptz not null default now(),
  nickname        text check (nickname is null or char_length(nickname) <= 24),
  bio             text check (bio is null or char_length(bio) <= 280),
  -- ok: shown publicly. pending: flagged by the filter, hidden until an admin approves. rejected: never shown.
  text_review     text not null default 'ok' check (text_review in ('ok','pending','rejected')),
  featured_stamps text[] not null default '{}' check (cardinality(featured_stamps) <= 3),
  is_public       boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index if not exists characters_owner_idx on wago.characters (owner_wallet);

-- Account-level settings, keyed by wallet. The primary WAGO lives here, not on the character.
create table if not exists wago.accounts (
  wallet       text primary key,
  primary_mint text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- Stamp catalogue. Admins add rows here; no deploy needed. Count-based or event-based rules live in unlock_rule.
create table if not exists wago.stamp_definitions (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique check (slug ~ '^[a-z0-9-]{3,40}$'),
  category      text not null check (category in ('origins','outdoors','community','environmental_impact','brand_appearances','seasonal')),
  title         text not null check (char_length(title) between 1 and 60),
  description   text not null default '',
  art_key       text,
  rarity        text not null default 'common' check (rarity in ('common','uncommon','rare','legendary')),
  unlock_rule   jsonb not null default '{}'::jsonb,
  -- A stamp can only be awarded through a named, checkable source. No source, no award.
  verification_source text not null check (verification_source in ('onchain','proof_of_grass','harvest','event_code','admin_review')),
  status        text not null default 'draft' check (status in ('draft','active','retired')),
  seasonal_start timestamptz,
  seasonal_end   timestamptz,
  sort_order    integer not null default 0,
  created_at    timestamptz not null default now()
);

create table if not exists wago.stamp_awards (
  id          uuid primary key default gen_random_uuid(),
  mint        text not null references wago.characters(mint) on delete cascade,
  stamp_id    uuid not null references wago.stamp_definitions(id),
  awarded_at  timestamptz not null default now(),
  awarded_by  text not null,            -- 'system:<source>' or an admin wallet
  source_ref  text not null,            -- what verified it (event code id, review id, tx signature ...)
  unique (mint, stamp_id)
);

create table if not exists wago.admins (
  wallet     text primary key,
  role       text not null default 'admin' check (role in ('admin','moderator')),
  created_at timestamptz not null default now()
);

create table if not exists wago.audit_log (
  id      bigint generated always as identity primary key,
  at      timestamptz not null default now(),
  actor   text not null,
  action  text not null,
  target  text,
  detail  jsonb not null default '{}'::jsonb
);
create index if not exists audit_log_at_idx on wago.audit_log (at desc);

-- One-time sign-in challenges (short-lived).
create table if not exists wago.login_nonces (
  nonce      text primary key,
  wallet     text not null,
  expires_at timestamptz not null,
  used_at    timestamptz
);

-- Fixed-window rate limits shared by every serverless instance.
create table if not exists wago.rate_limits (
  key          text not null,
  window_start timestamptz not null,
  hits         integer not null default 0,
  primary key (key, window_start)
);

-- Locked down: the browser keys can reach nothing here. Only the server's service-role key (which bypasses RLS) can.
alter table wago.characters        enable row level security;
alter table wago.accounts          enable row level security;
alter table wago.stamp_definitions enable row level security;
alter table wago.stamp_awards      enable row level security;
alter table wago.admins            enable row level security;
alter table wago.audit_log         enable row level security;
alter table wago.login_nonces      enable row level security;
alter table wago.rate_limits       enable row level security;
revoke all on all tables in schema wago from anon, authenticated;
revoke usage on schema wago from anon, authenticated;
grant usage on schema wago to service_role;
grant all on all tables in schema wago to service_role;

-- Atomic helpers used by the API (one round trip, no race).
create or replace function wago.bump_rate_limit(p_key text, p_window_start timestamptz)
returns integer language sql security definer set search_path = wago as $$
  insert into wago.rate_limits (key, window_start, hits) values (p_key, p_window_start, 1)
  on conflict (key, window_start) do update set hits = wago.rate_limits.hits + 1
  returning hits;
$$;
revoke all on function wago.bump_rate_limit(text, timestamptz) from public, anon, authenticated;
grant execute on function wago.bump_rate_limit(text, timestamptz) to service_role;
