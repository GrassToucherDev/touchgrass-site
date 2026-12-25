-- WAGO Origins stamps, part 4 (additive; run after 002). Safe to re-run.
-- Lets a stamp stay with the HOLDER (their wallet) instead of the NFT. Used for stamps that record a person showing up in
-- real life, like attending an event or a cleanup. Everything else keeps today's behavior: the stamp stays with the NFT.

alter table wago.stamp_definitions add column if not exists bound_to text not null default 'nft' check (bound_to in ('nft','holder'));

-- For a holder-bound award, the wallet that earned it. (mint still records which WAGO they brought.)
alter table wago.stamp_awards add column if not exists holder_wallet text;
create index if not exists stamp_awards_holder_idx on wago.stamp_awards (holder_wallet) where holder_wallet is not null;
-- One per wallet per stamp (or per award key), no matter how many WAGOs that wallet holds.
create unique index if not exists stamp_awards_holder_unique on wago.stamp_awards (holder_wallet, stamp_id, award_key) where holder_wallet is not null;

-- The in-person stamps. Change any of these later in the admin, as long as nobody has earned it yet.
update wago.stamp_definitions set bound_to = 'holder'
 where slug in ('event-participant','beach-cleanup','park-cleanup','volunteer','special-events');
