-- 0037: raw events and tabs in hourly partitions, tab stages in daily ones, each dropped whole, within a space budget
-- (owner, 2026-12-06: step 2 of keeping the project on Supabase's Free plan, whose database is capped at 500 MB).
--
-- Why: maintain_events deleted old rows 10,000 at a time. A delete leaves the space in the table and its indexes, so
-- after each viral peak the raw tables stayed the size they had at the peak: on 2026-12-06 events took 198 MB for 28 MB
-- of rows, event_sessions 117 MB for 29,000 tabs, event_tab_days 20 MB for 6,500. Dropping a partition gives its space
-- back at once. And 48 hours of raw events at viral rates (1.6 million events a day on 2026-11-13) is ~400 MB by
-- itself, so their space has a budget: past it, the oldest hours go sooner, but never an hour the rollups do not have
-- yet. The admin page reads only rollups (and the raw hour not rolled yet), so a shorter raw window changes nothing on
-- it.
--
-- What changes
--   * public.events is partitioned by created_at, an hour a partition (UTC); public.event_sessions by first_at, the
--     same; public.event_tab_days by day, a day a partition, with a row per tab AND day (it kept one per tab, for its
--     latest day: the same counts, as hours roll in order). Partitions live in overflight_private: public's default
--     grants give anon every new table there, and the API never sees that schema. Each table also has a default
--     partition, which takes rows no partition covers (the cron stopped): new partitions then start after its rows, and
--     it is emptied once its last row is old enough.
--   * Indexes: events keeps created_at only (no primary key: nothing reads by id, and the unused inserted_at index
--     goes), event_sessions an index on sid (no unique one: it cannot span partitions, see log_events), event_tab_days
--     its key (sid, day). The columns are unchanged.
--   * event_partitions(), run at the end of maintain_events (:17) and on its own at :47:
--       1. makes this hour's partitions and the next six (today's and tomorrow's for tab stages): created, then
--          attached, which takes only a SHARE UPDATE EXCLUSIVE lock on the parent, so inserts carry on;
--       2. drops the partitions past event_raw_cutoff (48 hours, as before) and the tab stages of days before the one
--          being rolled (as before);
--       3. then, while events and tabs take more than event_raw_budget() (120 MB: 48 hours on a quiet day, ~15 on a
--          day like 2026-11-26), drops the oldest partitions whose hours every rollup has (event_hours and
--          event_hour_dims), events before the tabs of the same hour, and tabs only from 3 hours old;
--       4. records the raw tables' size, their oldest event and the last budget cut in event_maint, for the admin
--          page's health line.
--     Dropping a partition locks its whole table, so the drops are chosen first, then both tables are locked at once,
--     tabs before events, the order log_events takes them in (a batch never holds one while it waits for the other,
--     so the two cannot deadlock). Logging waits for the drops, milliseconds; if the locks are not had within a second,
--     the drops wait for the next run. A tab browsing for more than 48 hours loses its row with its hour; its next
--     batch makes a new one (every batch carries the tab's context), so only its per-tab limits start again.
--   * log_events is 0036's, already live: a tab's first batch takes an advisory lock on its id, as no unique key on sid
--     spans the partitions, and a batch's update reads one partition. The tab's lookup reads each partition's sid
--     index.
--   * roll_event_hour_dims upserts a tab's stages on (sid, day); event_hour_aggregates joins them on both.
--   * maintain_events: 0035's, without the row-by-row deletes, then event_partitions in a block of its own, so the
--     hour's rollups are kept even if that fails (the error is kept in event_maint.parts_error).
--
-- The swap: the new tables are made beside the old ones, the events copied and those older than 30 minutes compared,
-- without blocking anyone; then the three old tables are locked (lock_timeout 2 s), the events that arrived meanwhile
-- copied and compared, the tabs and the tab stages copied, and the old tables dropped. Event logging waits for that
-- part, about a second at a quiet hour.
-- Apply away from :00, :17 and :47. Run again (scripts/backend-migrate.sh), it skips the swap.

set local lock_timeout = '2s';
set local timezone = 'UTC';

-- ── State for the health line ───────────────────────────────────────────────────────────────
alter table public.event_maint
  add column if not exists raw_bytes   bigint,
  add column if not exists raw_from    timestamptz,
  add column if not exists cut_at      timestamptz,
  add column if not exists parts_at    timestamptz,
  add column if not exists parts_error text;

-- ── Helpers ─────────────────────────────────────────────────────────────────────────────────
-- What events and tabs may take, partitions and indexes together.
create or replace function overflight_private.event_raw_budget()
returns bigint
language sql
immutable
as $$ select 120::bigint * 1024 * 1024 $$;

-- Each partition of p_parent, its bounds as written (times in UTC; a default partition has none) and its size.
create or replace function overflight_private.event_parts(p_parent regclass)
returns table (part regclass, lo text, hi text, bytes bigint)
language sql
stable
set search_path = public
set timezone = 'UTC'
as $$
  select c.oid::regclass,
         substring(pg_get_expr(c.relpartbound, c.oid) from 'FROM \(''([^'']*)''\)'),
         substring(pg_get_expr(c.relpartbound, c.oid) from 'TO \(''([^'']*)''\)'),
         pg_total_relation_size(c.oid)
  from pg_inherits i join pg_class c on c.oid = i.inhrelid
  where i.inhparent = p_parent
$$;

-- A partition of p_parent for [p_lo, p_hi), named <p_base>_p<p_tag>, in overflight_private. Made, then attached: CREATE
-- TABLE ... PARTITION OF would lock the parent against inserts. False when a lock was not had within lock_timeout.
create or replace function overflight_private.event_part_add(p_parent regclass, p_base text, p_tag text, p_lo text,
                                                              p_hi text)
returns boolean
language plpgsql
set search_path = public
set lock_timeout = '1s'
as $$
declare
  v_name text := p_base || '_p' || p_tag;
begin
  if to_regclass('overflight_private.' || v_name) is not null then return true; end if;
  execute format('create table overflight_private.%I (like %s including defaults)', v_name, p_parent);
  execute format('alter table %s attach partition overflight_private.%I for values from (%L) to (%L)', p_parent, v_name,
                 p_lo, p_hi);
  return true;
exception when lock_not_available then
  return false;
end
$$;

-- Empty a partition, then drop it (a default partition is only emptied). TRUNCATE locks the partition alone; DROP locks
-- the parent, so inserts wait for it: event_partitions locks the raw tables first, and lock_timeout is short (tab
-- stages), so an emptied partition whose drop timed out is dropped by a later run. False when it could not be
-- emptied.
create or replace function overflight_private.event_part_drop(p_part regclass, p_default boolean)
returns boolean
language plpgsql
set search_path = public
set lock_timeout = '1s'
as $$
begin
  begin
    execute format('truncate %s', p_part);
  exception when lock_not_available then
    return false;
  end;
  if not p_default then
    begin
      execute format('drop table %s', p_part);
    exception when lock_not_available then
      null;
    end;
  end if;
  return true;
end
$$;

-- Events' and tabs' partitions as time ranges [lo, hi), with their sizes. A default partition's range is its rows'
-- (hi just after the last one), null while it is empty.
create or replace function overflight_private.event_raw_parts()
returns table (part regclass, tbl text, lo timestamptz, hi timestamptz, bytes bigint, is_default boolean)
language plpgsql
stable
set search_path = public
set timezone = 'UTC'
as $$
declare
  t    record;
  v_lo timestamptz;
  v_hi timestamptz;
  v_d  regclass;
begin
  for t in select * from (values ('events', 'created_at'), ('event_sessions', 'first_at')) as v(tbl, key) loop
    return query
      select p.part, t.tbl, p.lo::timestamptz, p.hi::timestamptz, p.bytes, false
      from overflight_private.event_parts(('public.' || t.tbl)::regclass) p where p.hi is not null;
    v_d := to_regclass('overflight_private.' || t.tbl || '_default');
    if v_d is not null then
      execute format('select min(%I), max(%I) + interval ''1 microsecond'' from %s', t.key, t.key, v_d) into v_lo, v_hi;
      return query select v_d, t.tbl, v_lo, v_hi, pg_total_relation_size(v_d), true;
    end if;
  end loop;
end
$$;

-- Partitions ahead, old ones dropped, the budget kept (see the top of 0037). Runs inside maintain_events, after the
-- hour's rollups, and on its own at :47; never both at once.
create or replace function overflight_private.event_partitions()
returns void
language plpgsql
set search_path = public
set timezone = 'UTC'
set lock_timeout = '1s'
as $$
declare
  v_tz     text := overflight_private.admin_tz();
  v_hour   timestamptz := date_trunc('hour', now());
  v_today  date := (now() at time zone overflight_private.admin_tz())::date;
  v_h      timestamptz;
  v_d      date;
  v_max    timestamptz;
  v_maxd   date;
  v_keep   timestamptz;
  v_rolled timestamptz;
  v_total  bigint;
  v_cut    timestamptz;
  v_parts  regclass[] := '{}';
  v_dflts  boolean[] := '{}';
  t        record;
  v_p      record;
begin
  if not pg_try_advisory_xact_lock(hashtext('overflight.events.maintain')) then return; end if;

  -- 1. This hour and the next six, for events and tabs. A range the default partition holds rows in stays there: new
  --    partitions start after its last row.
  for t in select * from (values ('events', 'created_at'), ('event_sessions', 'first_at')) as v(tbl, key) loop
    select max(x.hi::timestamptz) into v_h from overflight_private.event_parts(('public.' || t.tbl)::regclass) x
    where x.hi is not null;
    execute format('select max(%I) from overflight_private.%I', t.key, t.tbl || '_default') into v_max;
    v_h := greatest(coalesce(v_h, v_hour), v_hour, date_trunc('hour', v_max) + interval '1 hour');
    while v_h < v_hour + interval '7 hours' loop
      exit when not overflight_private.event_part_add(('public.' || t.tbl)::regclass, t.tbl,
                                                       to_char(v_h, 'YYYYMMDDHH24'), v_h::text,
                                                       (v_h + interval '1 hour')::text);
      v_h := v_h + interval '1 hour';
    end loop;
  end loop;
  -- Tab stages: today and tomorrow (Eastern days, as the rollups count them).
  select max(x.hi::date) into v_d from overflight_private.event_parts('public.event_tab_days') x where x.hi is not null;
  select max(day) into v_maxd from overflight_private.event_tab_days_default;
  v_d := greatest(coalesce(v_d, v_today), v_today, v_maxd + 1);
  while v_d <= v_today + 1 loop
    exit when not overflight_private.event_part_add('public.event_tab_days', 'event_tab_days', to_char(v_d, 'YYYYMMDD'),
                                                     v_d::text, (v_d + 1)::text);
    v_d := v_d + 1;
  end loop;

  -- 2. Tab stages: a day's partition goes once a later day's hours are being rolled (as maintain_events deleted them).
  v_d := (select (max(hour) at time zone v_tz)::date from public.event_hour_dims);
  for v_p in select * from overflight_private.event_parts('public.event_tab_days') loop
    if v_p.hi is not null and v_p.hi::date <= v_d then
      perform overflight_private.event_part_drop(v_p.part, false);
    elsif v_p.hi is null and (select max(day) from overflight_private.event_tab_days_default) < v_d then
      perform overflight_private.event_part_drop(v_p.part, true);
    end if;
  end loop;

  -- 3. Events and tabs: what goes past event_raw_cutoff (48 hours, and never an hour or day the rollups do not have
  --    yet, as before 0037), then the budget's: the oldest partitions first, an hour's events before its tabs, only
  --    hours every hourly rollup has, and tabs only from 3 hours old (a tab still browsing keeps its row for the hour
  --    being rolled).
  v_keep := overflight_private.event_raw_cutoff();
  v_rolled := least(coalesce((select max(hour) + interval '1 hour' from public.event_hours), '-infinity'::timestamptz),
                    coalesce((select max(hour) + interval '1 hour' from public.event_hour_dims),
                             'infinity'::timestamptz));
  select coalesce(sum(r.bytes), 0) into v_total from overflight_private.event_raw_parts() r;
  for v_p in
    select * from overflight_private.event_raw_parts() r
    where r.hi <= greatest(v_keep, case when r.tbl = 'events' then v_rolled
                                        else least(v_rolled, now() - interval '3 hours') end)
    order by r.hi > v_keep, r.lo, r.tbl <> 'events'
  loop
    if v_p.hi <= v_keep then
      null;
    elsif v_total > overflight_private.event_raw_budget() then
      if v_p.hi > now() - interval '48 hours' then v_cut := now(); end if;
    else
      exit;
    end if;
    v_parts := v_parts || v_p.part;
    v_dflts := v_dflts || v_p.is_default;
    v_total := v_total - v_p.bytes;
  end loop;
  -- Dropping locks each table whole. Both locks are taken first, tabs then events, the order log_events takes them in:
  -- a batch half-way through never holds one while waiting for the other, so the two cannot deadlock. Logging waits
  -- for the drops (milliseconds); if a lock is not had within a second, they wait for the next run.
  if cardinality(v_parts) > 0 then
    begin
      lock table public.event_sessions, public.events in access exclusive mode;
      for i in 1 .. cardinality(v_parts) loop
        perform overflight_private.event_part_drop(v_parts[i], v_dflts[i]);
      end loop;
    exception when lock_not_available then
      v_cut := null;
    end;
  end if;

  -- 4. For the admin page's health line.
  update public.event_maint set
    raw_bytes = (select coalesce(sum(r.bytes), 0) from overflight_private.event_raw_parts() r),
    raw_from = (select min(created_at) from public.events),
    cut_at = coalesce(v_cut, cut_at),
    parts_at = now(),
    parts_error = null
  where id = 1;
end
$$;

-- ── The swap ────────────────────────────────────────────────────────────────────────────────
-- Once. scripts/backend-migrate.sh runs every migration again on each run: then the tables are already partitioned, and
-- only the indexes 0004 and 0005 made again on them go.
do $$
declare
  v_h   timestamptz;
  v_d   date;
  v_old timestamptz := now() - interval '30 minutes';  -- older events no longer change (see 1)
  t     record;
begin
  if (select relkind from pg_class where oid = 'public.events'::regclass) = 'p' then
    drop index if exists public.events_inserted_at_idx;
    drop index if exists public.event_sessions_first_at_idx;
    return;
  end if;

  -- The new tables, beside the old ones until the swap.
  create table public.events_p36 (
    id          bigint not null default nextval('public.events_id_seq'),
    created_at  timestamptz not null default now(),
    sid         text not null,
    type        text not null,
    props       jsonb not null default '{}'::jsonb,
    inserted_at timestamptz not null default now()
  ) partition by range (created_at);
  create index events_p36_created_at_idx on public.events_p36 (created_at);

  create table public.event_sessions_p36 (
    sid          text not null,
    first_at     timestamptz not null default now(),
    last_at      timestamptz not null default now(),
    device       text,
    country      text,
    ref_host     text,
    utm          text,
    app_version  text,
    n            integer not null default 0,
    lang         text,
    browser_lang text
  ) partition by range (first_at);
  create index event_sessions_p36_sid_idx on public.event_sessions_p36 (sid);

  create table public.event_tab_days_p36 (
    sid     text not null,
    day     date not null,                       -- an Eastern day in a rolled hour
    stages  int not null,                        -- what the tab did that day (event_stage_bit)
    constraint event_tab_days_p36_pkey primary key (sid, day)
  ) partition by range (day);

  -- public's default grants gave anon and authenticated these: as the tables they replace, no access but the
  -- functions'.
  alter table public.events_p36         enable row level security;
  alter table public.event_sessions_p36 enable row level security;
  alter table public.event_tab_days_p36 enable row level security;
  revoke all on table public.events_p36, public.event_sessions_p36, public.event_tab_days_p36
    from public, anon, authenticated, service_role;

  -- Hours from the oldest event kept to six ahead, for events and tabs. Older tabs (still browsing) go to the default
  -- partition and leave with the first cleanup.
  for t in select * from (values ('events'), ('event_sessions')) as v(tbl) loop
    v_h := coalesce(date_trunc('hour', (select min(created_at) from public.events)), date_trunc('hour', now()));
    while v_h < date_trunc('hour', now()) + interval '7 hours' loop
      perform overflight_private.event_part_add(('public.' || t.tbl || '_p36')::regclass, t.tbl,
                                                to_char(v_h, 'YYYYMMDDHH24'), v_h::text,
                                                (v_h + interval '1 hour')::text);
      v_h := v_h + interval '1 hour';
    end loop;
    execute format('create table overflight_private.%I (like public.%I including defaults)',
                   t.tbl || '_default', t.tbl || '_p36');
    execute format('alter table public.%I attach partition overflight_private.%I default',
                   t.tbl || '_p36', t.tbl || '_default');
  end loop;
  v_d := coalesce((select min(day) from public.event_tab_days),
                  (now() at time zone overflight_private.admin_tz())::date);
  while v_d <= (now() at time zone overflight_private.admin_tz())::date + 1 loop
    perform overflight_private.event_part_add('public.event_tab_days_p36', 'event_tab_days', to_char(v_d, 'YYYYMMDD'),
                                              v_d::text, (v_d + 1)::text);
    v_d := v_d + 1;
  end loop;
  create table overflight_private.event_tab_days_default (like public.event_tab_days_p36 including defaults);
  alter table public.event_tab_days_p36 attach partition overflight_private.event_tab_days_default default;

  -- 1. The events so far, while logging carries on (this reads the old table and locks nothing anyone waits for), and
  --    those older than 30 minutes compared: none arrives any more (log_events back-dates by 10 minutes at most) and,
  --    with maintain_events' lock held, none is deleted (its runs skip while this holds it).
  perform pg_advisory_xact_lock(hashtext('overflight.events.maintain'));
  insert into public.events_p36 (id, created_at, sid, type, props, inserted_at)
  select id, created_at, sid, type, props, inserted_at from public.events;
  if (select count(*) from public.events where created_at < v_old)
     <> (select count(*) from public.events_p36 where created_at < v_old) then
    raise exception '0037: the copy does not match the old events';
  end if;

  -- 2. Then, with logging held (in log_events' own order, so it never deadlocks with a batch): the events that arrived
  --    meanwhile, the last 30 minutes compared, the tabs and the tab stages copied whole, the old tables gone. Logging
  --    waits for this part only: a read of the tabs (117 MB on 2026-12-06), not of every event.
  lock table public.event_sessions, public.events, public.event_tab_days in access exclusive mode;
  insert into public.events_p36 (id, created_at, sid, type, props, inserted_at)
  select o.id, o.created_at, o.sid, o.type, o.props, o.inserted_at from public.events o
  where o.created_at >= v_old
    and not exists (select 1 from public.events_p36 n where n.id = o.id and n.created_at >= v_old);
  if (select count(*) from public.events where created_at >= v_old)
     <> (select count(*) from public.events_p36 where created_at >= v_old) then
    raise exception '0037: the copy does not match the old events';
  end if;
  insert into public.event_sessions_p36 (sid, first_at, last_at, device, country, ref_host, utm, app_version, n, lang,
                                         browser_lang)
  select sid, first_at, last_at, device, country, ref_host, utm, app_version, n, lang, browser_lang
  from public.event_sessions;
  insert into public.event_tab_days_p36 (sid, day, stages) select sid, day, stages from public.event_tab_days;

  alter sequence public.events_id_seq owned by none;
  drop table public.events;
  drop table public.event_sessions;
  drop table public.event_tab_days;
  alter table public.events_p36 rename to events;
  alter index public.events_p36_created_at_idx rename to events_created_at_idx;
  alter table public.event_sessions_p36 rename to event_sessions;
  alter index public.event_sessions_p36_sid_idx rename to event_sessions_sid_idx;
  alter table public.event_tab_days_p36 rename to event_tab_days;
  alter index public.event_tab_days_p36_pkey rename to event_tab_days_pkey;
  alter sequence public.events_id_seq owned by public.events.id;
end
$$;


-- ── roll_event_hour_dims: 0019's, tab stages per (sid, day) ─────────────────────────────────
create or replace function overflight_private.roll_event_hour_dims(p_max int default 8, p_start date default null)
returns int
language plpgsql
set search_path = public
set timezone = 'UTC'
set work_mem = '16MB'
as $$
declare
  v_tz  text := overflight_private.admin_tz();
  v_h   timestamptz;
  v_end timestamptz := date_trunc('hour', now() - interval '15 minutes');  -- an hour is closed 15 minutes after it ends
  v_n   int := 0;
begin
  perform pg_advisory_xact_lock(hashtext('overflight.events.maintain'));  -- maintain_events holds it already (re-entrant)
  select max(hour) + interval '1 hour' into v_h from public.event_hour_dims;
  if v_h is null then
    v_h := coalesce(p_start, greatest(coalesce((select max(day) + 1 from public.event_rolled), '-infinity'::date),
                                      (now() at time zone v_tz)::date))::timestamp at time zone v_tz;
  end if;
  while v_h < v_end and v_n < p_max loop
    -- 1. The hour's rows, against the tabs' stages before it.
    with a as materialized (
      select g.type, g.dim, g.val, g.n from overflight_private.event_hour_aggregates(v_h, v_h + interval '1 hour') g
    ),
    r as (
      select a.*, row_number() over (partition by a.type, a.dim order by a.n desc, a.val) as rk,
             overflight_private.event_keep(a.type, a.dim, false) as lim
      from a where a.dim <> ''
    ),
    kept as (
      insert into public.event_hour_dims (hour, type, dim, val, n)
      select v_h, a.type, a.dim, a.val, a.n from a where a.dim = ''
      union all select v_h, r.type, r.dim, r.val, r.n from r where r.rk <= r.lim
      on conflict (hour, type, dim, val) do nothing
    )
    insert into public.event_hour_rest (hour, type, dim, n)
    select v_h, r.type, r.dim, sum(r.n) from r where r.rk > r.lim group by 2, 3
    on conflict (hour, type, dim) do nothing;
    insert into public.event_hour_dims (hour, type, dim, val, n) values (v_h, 'session', '', '', 0)
    on conflict (hour, type, dim, val) do nothing;
    insert into public.event_hour_dists (hour, metric, v, n)
    select v_h, c.metric, c.v, sum(c.n) from overflight_private.event_dist_counts(v_h, v_h + interval '1 hour') c group by 2, 3
    on conflict (hour, metric, v) do nothing;
    -- 2. Then the tabs' stages move on: a row per tab and Eastern day (0037).
    insert into public.event_tab_days as d (sid, day, stages)
    select ev.sid, (v_h at time zone v_tz)::date, bit_or(overflight_private.event_stage_bit(ev.type))
    from public.events ev where ev.created_at >= v_h and ev.created_at < v_h + interval '1 hour' group by ev.sid
    on conflict (sid, day) do update set stages = d.stages | excluded.stages;
    v_h := v_h + interval '1 hour';
    v_n := v_n + 1;
  end loop;
  return v_n;
end
$$;


-- ── event_hour_aggregates: 0029's, tab stages joined on (sid, day) ──────────────────────────
create or replace function overflight_private.event_hour_aggregates(p_from timestamptz, p_to timestamptz)
returns table (day date, type text, dim text, val text, n bigint)
language sql
stable
set search_path = public
as $$
  with e as materialized (
    select (ev.created_at at time zone overflight_private.admin_tz())::date as day, ev.type, ev.sid,
           ev.type = 'search' and ev.props ? 'label'   as has_label,   case when ev.type = 'search' then ev.props ->> 'label' end   as label,
           ev.type = 'search' and ev.props ? 'country' as has_country, case when ev.type = 'search' then ev.props ->> 'country' end as s_country,
           ev.type = 'search' and ev.props ? 'source'  as has_source,  case when ev.type = 'search' then ev.props ->> 'source' end  as source,
           ev.type = 'search' and ev.props ? 'cell'    as has_cell,    case when ev.type = 'search' then ev.props ->> 'cell' end    as cell,
           ev.type in ('pass_open', 'share_action') and (ev.props ? 'sat' or ev.props ? 'norad') as has_sat,
           case when ev.type in ('pass_open', 'share_action') then coalesce(ev.props ->> 'sat', 'NORAD ' || (ev.props ->> 'norad')) end as sat,
           ev.type = 'pass_open' and ev.props ? 'verdict' as has_verdict, case when ev.type = 'pass_open' then ev.props ->> 'verdict' end as verdict,
           case when ev.type = 'share_action' then ev.props ->> 'action' end as action,
           case when ev.type = 'timelapse_open' then ev.props ->> 'from' end as tl_from,
           case when ev.type = 'timelapse_share' then ev.props ->> 'action' end as tl_action,
           case when ev.type = 'support_click' then ev.props ->> 'from' end as sc_from
    from public.events ev
    where ev.created_at >= p_from and ev.created_at < p_to
  ),
  t as (select e.day, e.sid, bit_or(overflight_private.event_stage_bit(e.type)) as bits from e group by 1, 2),
  nw as materialized (
    select t.day, t.sid, t.bits & ~coalesce(d.stages, 0) as fresh
    from t left join public.event_tab_days d on d.sid = t.sid and d.day = t.day
  ),
  -- The tabs this window counts on their day: new that day (bit 1, every session breakdown) or searching for the first
  -- time that day (bit 2, browser_lang_searched), with their row's facts. ses: the first kind, 0027's ses.
  tabs as materialized (
    select nw.day, nw.fresh, coalesce(s.device, '') as device, coalesce(s.country, '') as country,
           coalesce(s.ref_host, '') as ref_host, coalesce(s.utm, '') as utm, coalesce(s.lang, '') as lang,
           coalesce(s.browser_lang, '') as browser_lang
    from nw left join public.event_sessions s on s.sid = nw.sid
    where nw.fresh & 3 <> 0
  ),
  ses as (select * from tabs where tabs.fresh & 1 = 1)
  select e.day, e.type, '', '', count(*) from e group by 1, 2
  union all select ses.day, 'session', '', '', count(*) from ses group by 1
  union all select ses.day, 'session', 'device', ses.device, count(*) from ses group by 1, 4
  union all select ses.day, 'session', 'country', ses.country, count(*) from ses group by 1, 4
  union all select ses.day, 'session', 'ref', ses.ref_host, count(*) from ses where ses.ref_host <> '' group by 1, 4
  union all select ses.day, 'session', 'utm', ses.utm, count(*) from ses where ses.utm <> '' group by 1, 4
  union all select ses.day, 'session', 'lang', ses.lang, count(*) from ses where ses.lang <> '' group by 1, 4
  union all select ses.day, 'session', 'browser_lang', ses.browser_lang, count(*) from ses where ses.browser_lang <> '' group by 1, 4
  union all select tabs.day, 'session', 'browser_lang_searched', tabs.browser_lang, count(*) from tabs
    where tabs.fresh & 2 <> 0 and tabs.browser_lang <> '' group by 1, 4
  union all select e.day, 'search', 'label', e.label, count(*) from e where e.has_label group by 1, 4
  union all select e.day, 'search', 'country', e.s_country, count(*) from e where e.has_country group by 1, 4
  union all select e.day, 'search', 'source', e.source, count(*) from e where e.has_source group by 1, 4
  union all select e.day, 'search', 'cell', e.cell, count(*) from e where e.has_cell group by 1, 4
  union all select e.day, e.type, 'sat', e.sat, count(*) from e where e.has_sat group by 1, 2, 4
  union all select e.day, 'pass_open', 'verdict', e.verdict, count(*) from e where e.has_verdict group by 1, 4
  union all select e.day, 'share_action', 'action', e.action, count(*) from e where e.type = 'share_action' group by 1, 4
  union all select e.day, 'timelapse_open', 'from', e.tl_from, count(*) from e where e.tl_from is not null group by 1, 4
  union all select e.day, 'timelapse_share', 'action', e.tl_action, count(*) from e where e.tl_action is not null group by 1, 4
  union all select e.day, 'support_click', 'from', e.sc_from, count(*) from e where e.sc_from is not null group by 1, 4
  union all select nw.day, 'funnel', 'stage', st.stage, count(*)
    from nw join (values (2, 'search'), (4, 'results'), (8, 'pass_open'), (16, 'lightbox_open'), (32, 'share_open'),
                         (64, 'share_action')) as st(bit, stage) on nw.fresh & st.bit <> 0
    group by 1, 4
$$;


-- ── maintain_events: 0035's without the row-by-row deletes, then event_partitions ───────────────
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

  -- The counters: the limit reads a minute of them, admin_live at most the 5 hours since the stored stats (0023).
  delete from overflight_private.event_rate where minute < now() - interval '6 hours';

  update public.event_maint set last_at = now() where id = 1;

  -- Raw events, tabs and tab stages go a partition at a time (0037), last: a drop holds its table's lock until this
  -- commits. In a block of its own, so the hour's rollups are kept if it fails.
  begin
    perform overflight_private.event_partitions();
  exception when others then
    update public.event_maint set parts_error = left(sqlerrm, 300) where id = 1;
  end;
end
$$;

-- ── Grants and the schedule ─────────────────────────────────────────────────────────────────
revoke all on all functions in schema overflight_private from public, anon, authenticated;

-- maintain_events runs it at :17, after the rollups; this run at :47 makes partitions and keeps the budget between.
select cron.schedule('watched-events-partitions', '47 * * * *', 'select overflight_private.event_partitions()');
