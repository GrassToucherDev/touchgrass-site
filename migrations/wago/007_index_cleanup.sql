-- Index cleanup, applied to Supabase on 2026-12-26 via the Supabase connector. Kept here as a record. Safe to re-run.
-- Speeds up lower(username) lookups on Submissions (leaderboard-style queries were scanning the whole table).
create index if not exists idx_submissions_username_lower on public."Submissions" (lower(username));
-- Exact duplicates of indexes that stay.
drop index if exists public.idx_challenges_challenged;
drop index if exists public.idx_challenges_challenger;
drop index if exists public.idx_streaks_username;
-- wago: indexes for two links the advisor flagged.
create index if not exists event_codes_stamp_id_idx on wago.event_codes (stamp_id);
create index if not exists stamp_awards_stamp_id_idx on wago.stamp_awards (stamp_id);
