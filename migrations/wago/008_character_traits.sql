-- 008: keep each WAGO's trait list (read from its public NFT metadata at sign-in) so Studio cards can print it.
-- Additive only: one new column with a default. Nothing is dropped or rewritten.
alter table wago.characters add column if not exists traits jsonb not null default '{}'::jsonb;
