-- WAGO launch tools (additive; run after 004). Safe to re-run.
--   * First Share: issued by the server when a holder saves or shares a Studio image.
--   * Event codes: an admin makes a code for an event; holders enter it to earn that event's stamp.
--   * Founding Explorer: goes automatically to holders who sign in during a launch window YOU set in the admin.

-- A new way for a stamp to be verified: the server saw the owner make a Studio image.
alter table wago.stamp_definitions drop constraint if exists stamp_definitions_verification_source_check;
alter table wago.stamp_definitions add constraint stamp_definitions_verification_source_check
  check (verification_source in ('onchain','proof_of_grass','harvest','event_code','admin_review','studio'));

update wago.stamp_definitions
   set verification_source = 'studio', issuance = 'automatic', status = 'active',
       unlock_rule = '{"text":"Download or share an image from WAGO Studio."}'::jsonb
 where slug = 'first-share';

-- Event Participant is earned once per event (each event code carries its own key).
update wago.stamp_definitions set repeatable = true where slug = 'event-participant';

-- Founding Explorer: automatic, but left as a DRAFT so nobody gets it until you pick the window.
-- In the admin: Stamps > Founding Explorer > set "Available from" and "Available until", then set the status to active.
update wago.stamp_definitions
   set verification_source = 'onchain', issuance = 'automatic', status = 'draft',
       unlock_rule = '{"text":"Hold a WAGO Origin and sign in during the launch window."}'::jsonb
 where slug = 'founding-explorer';

create table if not exists wago.event_codes (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique check (code ~ '^[A-Z0-9]{6,24}$'),
  label       text not null check (char_length(label) between 1 and 80),
  stamp_id    uuid not null references wago.stamp_definitions(id),
  award_key   text not null default 'once' check (award_key ~ '^[a-z0-9-]{1,40}$'),
  max_uses    integer check (max_uses is null or max_uses > 0),
  uses        integer not null default 0,
  expires_at  timestamptz,
  status      text not null default 'active' check (status in ('active','disabled')),
  created_by  text not null,
  created_at  timestamptz not null default now()
);
alter table wago.event_codes enable row level security;
revoke all on wago.event_codes from anon, authenticated;
grant all on wago.event_codes to service_role;
