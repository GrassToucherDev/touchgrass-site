-- WAGO Studio templates (additive only). Run by hand in the Supabase SQL editor AFTER 001 and 002. Safe to re-run.
-- Built-in templates live in the site code. This table holds templates that admins create or upload,
-- so new templates ship without a deploy. Holders only ever read active ones, through the server.

create table if not exists wago.studio_templates (
  slug            text primary key check (slug ~ '^[a-z0-9-]{3,40}$'),
  name            text not null check (char_length(name) between 1 and 60),
  category        text not null,
  size            text not null check (size in ('square','banner','story')),
  spec            jsonb not null default '{}'::jsonb,
  -- Optional artwork an admin uploads (PNG, WebP or JPEG, 400 KB max each), stored as base64 text.
  bg_mime         text,
  bg_b64          text,
  overlay_mime    text,
  overlay_b64     text,
  status          text not null default 'draft' check (status in ('draft','active','retired')),
  sort_order      integer not null default 0,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

alter table wago.studio_templates enable row level security;
revoke all on wago.studio_templates from anon, authenticated;
grant all on wago.studio_templates to service_role;
