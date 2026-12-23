-- WAGO Origins stamps, part 2 (additive; run after 001). Safe to re-run.
-- Adds the remaining stamp fields from the spec, lets a stamp be repeatable, and seeds the initial catalogue.
-- Nothing here touches NFT metadata, contracts, rewards or Proof of Grass tables.

alter table wago.stamp_definitions add column if not exists hidden     boolean not null default false;
alter table wago.stamp_definitions add column if not exists issuance   text    not null default 'manual' check (issuance in ('automatic','manual'));
alter table wago.stamp_definitions add column if not exists repeatable boolean not null default false;
alter table wago.stamp_definitions add column if not exists campaign   text check (campaign is null or char_length(campaign) <= 60);
alter table wago.stamp_definitions add column if not exists expires_at timestamptz;   -- optional: stop issuing after this date (earned stamps stay)

-- A repeatable stamp can be earned once per award_key (for example once per event). One-time stamps always use 'once'.
alter table wago.stamp_awards add column if not exists award_key text not null default 'once';
alter table wago.stamp_awards add column if not exists note text;
alter table wago.stamp_awards drop constraint if exists stamp_awards_mint_stamp_id_key;
create unique index if not exists stamp_awards_unique on wago.stamp_awards (mint, stamp_id, award_key);
create index if not exists stamp_awards_mint_idx on wago.stamp_awards (mint);

-- Initial catalogue. Requirement text is what a holder sees when they inspect a locked stamp (unlock_rule.text).
-- 'draft' = not shown to holders yet (needs an integration that is not live). Admins can change any of this without a deploy.
insert into wago.stamp_definitions (slug, category, title, description, rarity, unlock_rule, verification_source, issuance, status, sort_order) values
 ('first-steps',        'origins','First Steps',        'You claimed your WAGO.',                              'common',   '{"text":"Connect the wallet that holds your WAGO and sign in."}', 'onchain','automatic','active', 10),
 ('passport-activated', 'origins','Passport Activated', 'You made your WAGO''s Passport your own.',            'common',   '{"text":"Give your WAGO a nickname or a bio."}',                  'onchain','automatic','active', 20),
 ('founding-explorer',  'origins','Founding Explorer',  'Here from the very beginning.',                       'rare',     '{"text":"Awarded to early WAGO Origins holders."}',               'admin_review','manual','active', 30),
 ('first-share',        'origins','First Share',        'Your WAGO went out into the world.',                  'common',   '{"text":"Share a WAGO Studio creation."}',                        'onchain','automatic','draft', 40),
 ('first-adventure',    'outdoors','First Adventure',   'Your first outdoor adventure together.',              'common',   '{"text":"Complete a Proof of Grass outdoor adventure with this WAGO as your companion."}','proof_of_grass','automatic','draft', 10),
 ('adventures-7',       'outdoors','7 Outdoor Adventures','Seven adventures, one WAGO.',                      'uncommon', '{"text":"Complete 7 outdoor adventures."}',                       'proof_of_grass','automatic','draft', 20),
 ('adventures-30',      'outdoors','30 Outdoor Adventures','Thirty adventures in the books.',                  'rare',     '{"text":"Complete 30 outdoor adventures."}',                      'proof_of_grass','automatic','draft', 30),
 ('adventures-100',     'outdoors','100 Outdoor Adventures','A hundred days outside.',                         'legendary','{"text":"Complete 100 outdoor adventures."}',                     'proof_of_grass','automatic','draft', 40),
 ('nature-explorer',    'outdoors','Nature Explorer',   'Out exploring the wild places.',                      'uncommon', '{"text":"Awarded for a standout outdoor adventure."}',            'admin_review','manual','active', 50),
 ('grove-member',       'community','Grove Member',     'Part of a Grove.',                                    'common',   '{"text":"Join a Proof of Grass Grove."}',                         'proof_of_grass','automatic','draft', 10),
 ('community-contributor','community','Community Contributor','Helped make the community better.',            'uncommon', '{"text":"Awarded for a meaningful contribution to the community."}','admin_review','manual','active', 20),
 ('event-participant',  'community','Event Participant','Showed up to a Touch Grass event.',                    'common',   '{"text":"Take part in an official event and enter its code."}',   'event_code','manual','active', 30),
 ('community-challenge','community','Community Challenge','Finished a community challenge.',                   'uncommon', '{"text":"Complete a community challenge."}',                      'admin_review','manual','active', 40),
 ('beach-cleanup',      'environmental_impact','Beach Cleanup','Left the beach better than you found it.',     'rare',     '{"text":"Take part in a beach cleanup."}',                        'admin_review','manual','active', 10),
 ('park-cleanup',       'environmental_impact','Park Cleanup','Picked up for the park.',                       'rare',     '{"text":"Take part in a park cleanup."}',                         'admin_review','manual','active', 20),
 ('volunteer',          'environmental_impact','Volunteer','Gave your time to the outdoors.',                  'uncommon', '{"text":"Volunteer for an outdoor cause."}',                      'admin_review','manual','active', 30),
 ('environmental-champion','environmental_impact','Environmental Champion','A true champion of the outdoors.', 'legendary','{"text":"Awarded for sustained environmental impact."}',          'admin_review','manual','active', 40),
 ('officially-featured','brand_appearances','Officially Featured','Appeared in official Touch Grass content.',  'rare',     '{"text":"Be featured in official Touch Grass content."}',         'admin_review','manual','active', 10),
 ('gif-appearance',     'brand_appearances','GIF Appearance','Starred in an official GIF.',                   'rare',     '{"text":"Appear in an official GIF."}',                           'admin_review','manual','active', 20),
 ('animation-appearance','brand_appearances','Animation Appearance','Starred in an official animation.',      'legendary','{"text":"Appear in an official animation."}',                     'admin_review','manual','active', 30),
 ('community-spotlight','brand_appearances','Community Spotlight','Highlighted by the community team.',       'uncommon', '{"text":"Be highlighted in a community spotlight."}',             'admin_review','manual','active', 40),
 ('campaign-appearance','brand_appearances','Campaign Appearance','Part of an official campaign.',            'rare',     '{"text":"Appear in an official campaign."}',                      'admin_review','manual','active', 50),
 ('new-year',           'seasonal','New Year',          'Started the year outside.',                           'uncommon', '{"text":"Seasonal. Available around the new year."}',            'admin_review','manual','active', 10),
 ('spring',             'seasonal','Spring',            'Spring has sprung.',                                  'uncommon', '{"text":"Seasonal. Available in spring."}',                      'admin_review','manual','active', 20),
 ('summer',             'seasonal','Summer',            'Long days, outside.',                                 'uncommon', '{"text":"Seasonal. Available in summer."}',                      'admin_review','manual','active', 30),
 ('fall',               'seasonal','Fall',              'Leaves, layers and fresh air.',                       'uncommon', '{"text":"Seasonal. Available in fall."}',                        'admin_review','manual','active', 40),
 ('winter',             'seasonal','Winter',            'Bundled up and out the door.',                        'uncommon', '{"text":"Seasonal. Available in winter."}',                      'admin_review','manual','active', 50),
 ('special-events',     'seasonal','Special Events',    'There for a special moment.',                         'rare',     '{"text":"Awarded at special Touch Grass events."}',               'admin_review','manual','active', 60)
on conflict (slug) do nothing;
