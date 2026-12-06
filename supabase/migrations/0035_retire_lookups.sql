-- 0035: retire the per-search lookup: record_lookup, its three tables (lookups, lookup_cells, lookup_days), get_stats
-- and its cache (owner, 2026-12-06, ahead of moving the project to Supabase's Free plan).
--
-- Why: every search also called record_lookup from the browser (two requests with the CORS preflight), and the rows
-- were read by get_stats alone, which only the developer sandbox page calls. The admin page counts searches, places and
-- cells from the analytics events (search.cell, search.label, search.country; rollups 0019). The three tables were
-- 160 MB of a 576 MB database on 2026-12-06, lookup_days was never trimmed (only get_stats pruned it), and the calls
-- were about a quarter of all requests, ~45% on a viral day: on the Free plan the database is capped at 500 MB and the
-- replies' egress at 5 GB a month. The tables were exported in full before this ran (owner's copy, not in the repo).
--
-- What changes
--   * record_lookup keeps its signature and grants but does nothing: tabs still running an app from before 0035 call it
--     once per search until they reload. It may be dropped once the edge logs show no call for a while.
--   * get_stats, overflight_private.compute_stats and public.stats_cache are dropped (the sandbox no longer calls them).
--   * maintain_events is 0023's without the lookups prune.
--   * lookups, lookup_cells and lookup_days are dropped, with their indexes, policies and sequence.
-- Nothing else reads these tables (checked on production: only record_lookup, get_stats, compute_stats and
-- maintain_events mention them). Not idempotent on purpose for the drops' data, but safe to re-run: create or replace,
-- drop ... if exists.
--
-- Locks: dropping a table waits for a record_lookup call already using it, and maintain_events (cron at :17) deletes
-- from lookups; lock_timeout makes this fail fast instead of queueing the callers behind it. Apply away from :00 and :17.

set local lock_timeout = '5s';

-- ── record_lookup: a no-op for open tabs on an older app ────────────────────────────────────
create or replace function public.record_lookup(p_lat double precision, p_lon double precision, p_country text default null,
                                                p_label text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Retired in 0035: searches are counted by the analytics events. Kept so an old tab's call still answers 204.
  return;
end
$$;

-- ── maintain_events: 0023's, without the lookups prune ──────────────────────────────────────
create or replace function overflight_private.maintain_events()
returns void
language plpgsql
set search_path = public
set timezone = 'UTC'
as $$
declare
  v_tz     text := overflight_private.admin_tz();
  -- Events can be back-dated by at most 10 minutes (log_events' dt), so a day is closed 15 minutes after midnight.
  v_closed date := ((now() - interval '15 minutes') at time zone overflight_private.admin_tz())::date;
  v_next   date;
  v_keep   timestamptz;
  v_gone   int;
  v_t0     timestamptz;
begin
  if not pg_try_advisory_xact_lock(hashtext('overflight.events.maintain')) then return; end if;

  perform overflight_private.roll_event_hours(24);
  perform overflight_private.roll_event_hour_dims(8);

  -- One day per run, walking forward from the day after the last rolled one (or the first event's day).
  select max(day) + 1 into v_next from public.event_rolled;
  if v_next is null then
    select (min(created_at) at time zone v_tz)::date into v_next from public.events;
  end if;
  if v_next is not null and v_next < v_closed then
    perform overflight_private.roll_event_day(v_next);
  end if;

  -- Breakdowns past the 30d range: their counts are in the all-time tables. Day totals stay.
  delete from public.event_days where dim <> '' and day < v_closed - 31;
  delete from public.event_days_rest where day < v_closed - 31;
  delete from public.event_dists where day < v_closed - 31;

  -- Hourly rollups: today and yesterday, whole days already rolled (so they still start at a midnight).
  v_keep := least((v_closed - 1)::timestamp at time zone v_tz,
                  coalesce((select (max(day) + 1)::timestamp at time zone v_tz from public.event_rolled), '-infinity'::timestamptz));
  delete from public.event_hour_dims where hour < v_keep;
  delete from public.event_hour_rest where hour < v_keep;
  delete from public.event_hour_dists where hour < v_keep;
  -- The tabs' stages are read again only for the day being rolled.
  delete from public.event_tab_days where day < (select (max(hour) at time zone v_tz)::date from public.event_hour_dims);

  -- Raw events and tabs past 48 hours, in batches of 10k until none is left, at most 60 s for events and 20 s for
  -- tabs a run: up to ~600k events an hour on the Micro machine, more than the overall limit lets in (6000 a minute
  -- is 360k an hour).
  v_keep := overflight_private.event_raw_cutoff();
  v_t0 := clock_timestamp();
  loop
    delete from public.events where id in (
      select id from public.events where created_at < v_keep order by created_at limit 10000);
    get diagnostics v_gone = row_count;
    exit when v_gone < 10000 or clock_timestamp() - v_t0 > interval '60 seconds';
  end loop;
  -- A tab last seen before the cutoff has every event before it (created_at <= the insert time <= last_at).
  v_t0 := clock_timestamp();
  loop
    delete from public.event_sessions where sid in (
      select sid from public.event_sessions where first_at < v_keep and last_at < v_keep limit 10000);
    get diagnostics v_gone = row_count;
    exit when v_gone < 10000 or clock_timestamp() - v_t0 > interval '20 seconds';
  end loop;
  -- The counters: the limit reads a minute of them, admin_live at most the 5 hours since the stored stats (0023).
  delete from overflight_private.event_rate where minute < now() - interval '6 hours';

  update public.event_maint set last_at = now() where id = 1;
end
$$;

-- ── get_stats and its cache ─────────────────────────────────────────────────────────────────
drop function if exists public.get_stats();
drop function if exists overflight_private.compute_stats();
drop table if exists public.stats_cache;

-- ── The lookup tables ───────────────────────────────────────────────────────────────────────
drop table if exists public.lookups;
drop table if exists public.lookup_days;
drop table if exists public.lookup_cells;
