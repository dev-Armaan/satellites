-- 0041: how long the lead photo takes (owner, 2026-12-27).
--
-- The share of searches whose results opened before their lead photo was ready went from about 20 % in late November
-- to about 65 % a month later, and nothing recorded why: t_hero is only the end of the wait, cut off at the app's own
-- limit. The app now also sends, from the same quarter of tabs, `e_photo`: whole milliseconds from asking the archive for the
-- lead photo to having it, or to the moment the results stopped waiting (src/app/telemetry.ts searchLegs).
--
-- What changes: the name joins search_leg_keys(). event_props (0034), event_dist_counts (0031) and
-- admin_stats_compute (0032) all read that list, so it is kept, rolled up and shown like the other legs. No table
-- changes, nothing backfilled. Until this is applied the number is dropped like any prop the database does not know.
-- Idempotent: create or replace, which keeps the function's grants.

create or replace function overflight_private.search_leg_keys()
returns text[]
language sql immutable
set search_path = public
as $$
  select array['t_report', 't_camera', 't_settle', 't_hero', 'e_catalog', 'e_passes', 'e_archive', 'e_photo', 'ahead']
$$;

revoke all on function overflight_private.search_leg_keys() from public, anon, authenticated;
