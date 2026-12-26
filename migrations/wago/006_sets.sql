-- WAGO sets (additive; run after 005). Safe to re-run.
--   * A set is a named list of things to hold, e.g. "Elemental": one WAGO of each elemental skin.
--   * A member can ask for a WAGO trait (collection 'wago' + trait) or for any NFT from a collection (cross-collection sets).
--   * The badge is all-or-nothing and live: a wallet has a row in set_completions only while it holds every member.
--     When a piece is sold the row is deleted; completing again later starts a new completed_at (that is the board order).
--   * Nothing here is shown to holders yet. Sets stay draft until you activate them in the admin.

create table if not exists wago.sets (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9-]{2,40}$'),
  title       text not null check (char_length(title) between 1 and 60),
  description text not null default '' check (char_length(description) <= 280),
  status      text not null default 'draft' check (status in ('draft','active','retired')),
  members     jsonb not null default '[]'::jsonb,
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
alter table wago.sets enable row level security;
revoke all on wago.sets from anon, authenticated;
grant all on wago.sets to service_role;

create table if not exists wago.set_completions (
  set_id       uuid not null references wago.sets(id) on delete cascade,
  wallet       text not null,
  completed_at timestamptz not null default now(),
  primary key (set_id, wallet)
);
create index if not exists set_completions_order on wago.set_completions (set_id, completed_at);
alter table wago.set_completions enable row level security;
revoke all on wago.set_completions from anon, authenticated;
grant all on wago.set_completions to service_role;

-- Holders choose whether they appear on the public set board. Off by default.
alter table wago.accounts add column if not exists board_opt_in boolean not null default false;
