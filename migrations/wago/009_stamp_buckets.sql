-- WAGO Origins stamps, part 9 (run after 004). Safe to re-run. Nothing has been earned yet at the time of writing (0 awards).
-- Adds a third "stays with" value so one-time setup stamps can follow the WAGO but be cleared when it is sold:
--   nft       stays with the WAGO forever (the character's history)
--   nft_owner on the WAGO, cleared when it changes owner (the new owner earns their own)
--   holder    stays with the person's wallet

alter table wago.stamp_definitions drop constraint if exists stamp_definitions_bound_to_check;
alter table wago.stamp_definitions add constraint stamp_definitions_bound_to_check check (bound_to in ('nft','nft_owner','holder'));

-- The one-time setup stamps reset on sale (founding-explorer was moved here afterwards, with the same statement).
update wago.stamp_definitions set bound_to = 'nft_owner' where slug in ('first-steps','passport-activated','first-share','founding-explorer');

-- Stamps about what a person did outdoors or contributed stay with the person.
update wago.stamp_definitions set bound_to = 'holder'
 where slug in ('new-year','spring','summer','fall','winter','nature-explorer','environmental-champion',
                'community-contributor','community-challenge','grove-member','first-adventure','adventures-7','adventures-30','adventures-100');
-- Brand appearances (officially-featured, gif-appearance, animation-appearance, community-spotlight, campaign-appearance) stay 'nft'.
