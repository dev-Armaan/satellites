-- 0040: event logging through a buffer (owner, 2026-12-06: step 5 of keeping the project on Supabase's Free plan).
--
-- Why: every batch a tab sends (one every few seconds while it is busy) was one request to the database, 30,000 to
-- 60,000 a day now and 2,500 a minute at a viral peak, each its own transaction and connection. The Worker now
-- hands each batch to one Cloudflare Durable Object (worker/eventBuffer.ts), which keeps them in order and sends
-- what it holds every 10 seconds in one call, log_events_many: about 9,000 calls a day whatever the traffic. While
-- the database is slow or down the batches wait there (an hour at most) instead of being lost. On a day busier than
-- the database's limits allow, the buffer lets visits in or turns them away whole, and both it and the database
-- count what they turned away, by the hour (event_missed), for the admin page's health line.
--
-- What changes
--   * log_events' body becomes overflight_private.log_batch(batch, age, strict), unchanged but for three things: it
--     says what became of the batch (events stored; 0 none; -1 or -2 refused by the overall limit, a known tab or a
--     new one; -3 not a batch, where strict raises as before); an event is dated back by how long the buffer held its
--     batch as well as its own dt, together at most 10 minutes (the hourly rollups close an hour 15 minutes after it
--     ends); and the batch is counted in event_rate (batches; relayed when it came through the buffer).
--   * log_events(batch), for the Worker's fallback (the buffer unreachable, or switched off), stores as before and
--     counts what the overall limit refused.
--   * log_events_many(key, flush): the buffer's call, with the Worker's key (0039). Each batch carries the buffer's
--     number for it, and the database keeps the highest it has stored (event_buffer), so a call repeated after its
--     answer was lost stores nothing twice. A bad batch is skipped and counted, never an error, so one cannot hold up
--     the rest. What the buffer turned away comes as entries of its own ({"missed": {...}}), numbered the same way.
--   * admin_health() adds what was missed in the last 24 hours and how the last hour's batches came.
-- Not changed: what a batch may contain, the limits, the rollups and their schedule.
--
-- Apply clear of :17 and :47, as 0023 (the new columns need event_rate to itself for a moment; lock_timeout stops the
-- migration, changing nothing, rather than keep log_events calls waiting past their own 3 s statement timeout).
-- Idempotent: if not exists, create or replace.

set local lock_timeout = '2s';

-- Nullable, no default: null is "not counted" (a row from before this migration).
alter table overflight_private.event_rate
  add column if not exists batches int,
  add column if not exists relayed int;

-- What was turned away, by the hour of its report: visits (a tab's first batch) and events. 16 rows an hour at
-- most, by tab, as event_rate, so concurrent refusals rarely wait on one row. Kept 31 days.
create table if not exists overflight_private.event_missed (
  hour   timestamptz not null,
  shard  smallint not null check (shard between 0 and 15),
  visits int not null default 0,
  events int not null default 0,
  primary key (hour, shard)
);
alter table overflight_private.event_missed enable row level security;

-- The highest entry each buffer has had stored. A buffer names itself (a random id it keeps), so one whose storage
-- was lost starts a row of its own rather than having its first entries taken for repeats.
create table if not exists overflight_private.event_buffer (
  buffer  text primary key,
  last_id bigint not null default 0,
  at      timestamptz not null default now()
);
alter table overflight_private.event_buffer enable row level security;

-- ── One batch: 0036's log_events, saying what became of it ─────────────────────────────────
create or replace function overflight_private.log_batch(batch jsonb, p_age bigint, p_strict boolean)
returns int
language plpgsql
set search_path = public
as $$
declare
  v_sid    text;
  v_ctx    jsonb;
  v_events jsonb;
  v_n      int;
  v_ses    record;                  -- not public.event_sessions: 0037 replaces that table, and its row type with it
  v_known  boolean;
  v_room   int;
  v_ref    text;
  ev       jsonb;
  v_type   text[] := '{}';
  v_props  jsonb[] := '{}';
  v_dts    bigint[] := '{}';
  v_p      jsonb;
  v_take   int;
  i        int;
  v_minute timestamptz := date_trunc('minute', now());
  v_recent numeric;
  v_searches int := 0;
  v_shares int := 0;
  v_tabs   int := 0;
  v_active int := 0;
  v_lapses int := 0;
  -- The app's languages (0027; 0028 adds ru, vi, fa and hi; 0032 puts hu in hi's place; 0033 th in fa's), exactly
  -- api/_lib/i18n/locales.ts LOCALES.
  v_langs  constant text[] := array['en', 'es', 'fr', 'de', 'pt-BR', 'it', 'nl', 'pl', 'tr', 'id', 'uk', 'ja', 'ko',
                                    'zh-Hans', 'zh-Hant', 'ar', 'ru', 'vi', 'hu', 'th'];
  v_lang   text;
  v_blang  text;
  v_relay  int := case when p_age is null then 0 else 1 end;
begin
  -- A batch that is not one: log_events refuses it (p_strict), a flush of many skips it (-3).
  if batch is null or jsonb_typeof(batch) is distinct from 'object' or octet_length(batch::text) > 16384 then
    if p_strict then raise exception 'invalid batch' using errcode = '22023'; end if;
    return -3;
  end if;
  v_sid := batch ->> 'sid';
  if jsonb_typeof(batch -> 'sid') is distinct from 'string' or v_sid !~ '^[A-Za-z0-9_-]{16,32}$' then
    if p_strict then raise exception 'invalid session' using errcode = '22023'; end if;
    return -3;
  end if;
  v_events := batch -> 'events';
  if jsonb_typeof(v_events) is distinct from 'array' then
    if p_strict then raise exception 'invalid events' using errcode = '22023'; end if;
    return -3;
  end if;
  v_n := jsonb_array_length(v_events);
  if v_n = 0 then return 0; end if;
  if v_n > 50 then
    if p_strict then raise exception 'too many events' using errcode = '22023'; end if;
    return -3;
  end if;

  -- Limits, before any per-event work (0020: constant cost, whatever the traffic): 2000 events per tab overall; 120 a
  -- minute per tab, on average since its first batch (and 120 in its first minute); 6000 events + new tabs a minute
  -- overall, over a sliding minute of the event_rate counters.
  select * into v_ses from public.event_sessions where sid = v_sid;
  v_known := found;
  if v_known and v_ses.n >= 2000 then return 0; end if;
  v_room := 2000 - coalesce(v_ses.n, 0);
  if v_known then
    v_room := least(v_room, (120 * (1 + floor(extract(epoch from now() - v_ses.first_at) / 60)))::int - v_ses.n);
  end if;
  if v_room <= 0 then return 0; end if;
  select coalesce(sum(r.n) filter (where r.minute = v_minute), 0)
         + coalesce(sum(r.n) filter (where r.minute = v_minute - interval '1 minute'), 0)
           * (1 - extract(epoch from now() - v_minute) / 60)
    into v_recent
  from overflight_private.event_rate r where r.minute >= v_minute - interval '1 minute';
  if v_recent >= 6000 then return case when v_known then -1 else -2 end; end if;

  v_ctx := case when jsonb_typeof(batch -> 'ctx') = 'object' then batch -> 'ctx' else '{}'::jsonb end;
  -- The language the app was showing when the batch was sent (0027): one of its locales, else none.
  v_lang := overflight_private.jenum(v_ctx, 'lang', v_langs);
  -- The browser's first language (0028): its primary subtag, any language, else none.
  v_blang := overflight_private.jmatch(v_ctx, 'browser_lang', '^[a-z]{2,3}$', 3);
  for ev in select value from jsonb_array_elements(v_events) loop
    exit when cardinality(v_type) >= v_room;
    continue when jsonb_typeof(ev) is distinct from 'object' or jsonb_typeof(ev -> 'type') is distinct from 'string';
    v_p := overflight_private.event_props(ev ->> 'type', ev -> 'p');
    continue when v_p is null;
    v_type := array_append(v_type, ev ->> 'type');
    if ev ->> 'type' = 'search' then v_searches := v_searches + 1;
    elsif ev ->> 'type' = 'share_action' then v_shares := v_shares + 1;
    elsif ev ->> 'type' = 'timelapse_open' then v_lapses := v_lapses + 1; end if;
    v_props := array_append(v_props, v_p);
    v_dts := array_append(v_dts, coalesce(overflight_private.jint(ev, 'dt', 0, 600000), 0));
  end loop;
  v_take := cardinality(v_type);
  if v_take = 0 then return 0; end if; -- nothing acceptable: no tab row either

  if not v_known then
    -- A tab's first batch (0036): no unique key on sid spans the hourly partitions, so of two first batches at once the
    -- second waits here for the first, then finds its row.
    perform pg_advisory_xact_lock(36, hashtext(v_sid));
    select * into v_ses from public.event_sessions where sid = v_sid;
    v_known := found;
  end if;
  if not v_known then
    v_ref := lower(v_ctx ->> 'ref');
    if jsonb_typeof(v_ctx -> 'ref') is distinct from 'string' or char_length(v_ref) > 100 or v_ref !~ '^([a-z0-9-]+\.)+[a-z]{2,}$' then
      v_ref := null;
    end if;
    insert into public.event_sessions (sid, device, country, ref_host, utm, app_version, lang, browser_lang)
    values (
      v_sid,
      overflight_private.jenum(v_ctx, 'device', array['phone', 'tablet', 'desktop']),
      overflight_private.jmatch(v_ctx, 'country', '^[a-z]{2}$', 2),
      v_ref,
      nullif(concat_ws(' / ',
        overflight_private.clean_masked(v_ctx ->> 'utm_source', 40),
        overflight_private.clean_masked(v_ctx ->> 'utm_medium', 40),
        overflight_private.clean_masked(v_ctx ->> 'utm_campaign', 60)), ''),
      overflight_private.jmatch(v_ctx, 'v', '^([0-9a-f]{7}|\d{1,4}\.\d{1,4}\.\d{1,4}|dev)$', 24),
      v_lang,
      v_blang);
    v_tabs := 1;
    v_active := 1;
  else
    if (v_ses.last_at at time zone overflight_private.admin_tz())::date < (now() at time zone overflight_private.admin_tz())::date then
      v_tabs := 1;  -- a tab counts once a day (0019): its first batch of this Eastern day
    end if;
    if v_ses.last_at < date_trunc('hour', now()) then
      v_active := 1;  -- and once an hour in the hourly chart (event_hours.active): its first batch of this hour
    end if;
  end if;

  -- An event is dated by when it happened: its dt (how long the app held it) and, through the buffer, how long the
  -- buffer held its batch (p_age), together at most 10 minutes back, as dt alone always was (the hourly rollups wait
  -- for that).
  for i in 1 .. v_take loop
    insert into public.events (created_at, sid, type, props)
    values (now() - make_interval(secs => least(v_dts[i] + coalesce(p_age, 0), 600000) / 1000.0), v_sid, v_type[i],
            v_props[i]);
  end loop;

  -- A batch that names a language replaces the tab's (a switch in the language menu); one that names none keeps it.
  -- The browser's language stays as the tab's first batch to name one gave it (a row from before 0028 takes its next).
  -- Its first_at names its partition (a new row's is now(), this transaction's).
  update public.event_sessions set last_at = now(), n = n + v_take, lang = coalesce(v_lang, lang),
    browser_lang = coalesce(browser_lang, v_blang) where sid = v_sid and first_at = coalesce(v_ses.first_at, now());

  -- Count them (and a new tab) for the overall limit. 16 rows a minute, by tab, so concurrent batches rarely wait on
  -- the same row. The same row counts the batch's searches, shares and tabs for admin_live (0023), the tabs active
  -- this hour (0025), the time-lapse opens (0026), and the batches, and those the buffer relayed (0040). A row an earlier
  -- log_events made has nulls there, and stays null: that minute was not counted in full.
  insert into overflight_private.event_rate as r (minute, shard, n, searches, shares, tabs, active, timelapses, batches,
                                                  relayed)
  values (v_minute, hashtext(v_sid) & 15, v_take + case when v_known then 0 else 1 end, v_searches, v_shares, v_tabs,
          v_active, v_lapses, 1, v_relay)
  on conflict (minute, shard) do update set n = r.n + excluded.n, searches = r.searches + excluded.searches,
    shares = r.shares + excluded.shares, tabs = r.tabs + excluded.tabs, active = r.active + excluded.active,
    timelapses = r.timelapses + excluded.timelapses, batches = r.batches + excluded.batches,
    relayed = r.relayed + excluded.relayed;
  return v_take;
end
$$;

-- ── A tab's batch, straight from the Worker ─────────────────────────────────────────────────
create or replace function public.log_events(batch jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_r int := overflight_private.log_batch(batch, null, true);
begin
  if v_r in (-1, -2) then
    insert into overflight_private.event_missed as m (hour, shard, visits, events)
    values (date_trunc('hour', now()), hashtext(batch ->> 'sid') & 15, case when v_r = -2 then 1 else 0 end,
            jsonb_array_length(batch -> 'events'))
    on conflict (hour, shard) do update set visits = m.visits + excluded.visits, events = m.events + excluded.events;
  end if;
end
$$;

-- ── The buffer's batches, many at once ──────────────────────────────────────────────────────
-- flush: {"buffer": "<its id>", "entries": [[id, ageMs, entry], …]}, ids rising, at most 500 entries; an entry is a
-- tab's batch ({sid, ctx, events}, as log_events takes) or {"missed": {"visits": n, "events": n}}. Returns
-- {"stored": events, "batches": n, "refused": n, "invalid": n, "repeats": n, "last": the highest id stored}.
create or replace function public.log_events_many(p_key text, p_flush jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_buf     text;
  v_entries jsonb;
  v_last    bigint;
  e         jsonb;
  v_id      bigint;
  v_age     bigint;
  v_r       int;
  v_stored  int := 0;
  v_batches int := 0;
  v_refused int := 0;
  v_invalid int := 0;
  v_repeats int := 0;
  v_visits  bigint := 0;
  v_events  bigint := 0;
begin
  if not overflight_private.worker_key_ok(p_key) then raise exception 'not allowed' using errcode = '42501'; end if;
  v_buf := p_flush ->> 'buffer';
  v_entries := p_flush -> 'entries';
  if jsonb_typeof(p_flush -> 'buffer') is distinct from 'string' or v_buf !~ '^[A-Za-z0-9_-]{8,64}$'
     or jsonb_typeof(v_entries) is distinct from 'array' or jsonb_array_length(v_entries) > 500 then
    raise exception 'invalid flush' using errcode = '22023';
  end if;

  -- The buffer's row, locked: two calls of one buffer (there should never be two) store one after the other.
  insert into overflight_private.event_buffer (buffer) values (v_buf) on conflict (buffer) do nothing;
  select b.last_id into v_last from overflight_private.event_buffer b where b.buffer = v_buf for update;

  for e in select value from jsonb_array_elements(v_entries) loop
    v_id := case when jsonb_typeof(e -> 0) = 'number' and (e ->> 0)::numeric between 1 and 9e15
                 then trunc((e ->> 0)::numeric)::bigint end;
    if jsonb_typeof(e) is distinct from 'array' or v_id is null then
      v_invalid := v_invalid + 1;
      continue;
    end if;
    if v_id <= v_last then  -- stored by an earlier call whose answer the buffer did not get
      v_repeats := v_repeats + 1;
      continue;
    end if;
    v_last := v_id;
    if jsonb_typeof(e -> 2 -> 'missed') = 'object' then
      v_visits := v_visits + coalesce(overflight_private.jint(e -> 2 -> 'missed', 'visits', 0, 1e6), 0);
      v_events := v_events + coalesce(overflight_private.jint(e -> 2 -> 'missed', 'events', 0, 1e8), 0);
      continue;
    end if;
    v_age := case when jsonb_typeof(e -> 1) = 'number' then greatest(0, least((e ->> 1)::numeric, 864e5))::bigint
                  else 0 end;
    v_r := overflight_private.log_batch(e -> 2, v_age, false);
    if v_r > 0 then
      v_stored := v_stored + v_r;
      v_batches := v_batches + 1;
    elsif v_r in (-1, -2) then
      v_refused := v_refused + 1;
      v_visits := v_visits + case when v_r = -2 then 1 else 0 end;
      v_events := v_events + jsonb_array_length(e -> 2 -> 'events');
    elsif v_r = -3 then
      v_invalid := v_invalid + 1;
    end if;
  end loop;

  update overflight_private.event_buffer set last_id = v_last, at = now() where buffer = v_buf;
  if v_visits > 0 or v_events > 0 then
    insert into overflight_private.event_missed as m (hour, shard, visits, events)
    values (date_trunc('hour', now()), 0, v_visits, v_events)
    on conflict (hour, shard) do update set visits = m.visits + excluded.visits, events = m.events + excluded.events;
  end if;
  -- Kept a month (a few rows an hour on a bad day, none on a good one); a buffer not heard from in a month is gone.
  delete from overflight_private.event_missed where hour < now() - interval '31 days';
  delete from overflight_private.event_buffer where at < now() - interval '31 days';
  return jsonb_build_object('stored', v_stored, 'batches', v_batches, 'refused', v_refused, 'invalid', v_invalid,
                            'repeats', v_repeats, 'last', v_last);
end
$$;

-- ── The health line: admin_health (0039) with the events' way in ───────────────────────────
-- missedVisits, missedEvents: turned away in the last 24 hours (by the buffer, or by the database's overall limit).
-- batches, relayed: the last hour's batches stored, and how many came through the buffer (null before this migration
-- counted them). bufferAt: the buffer's last call.
create or replace function public.admin_health()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_m   record;
  v_db  bigint;
  v_mis record;
  v_bat record;
begin
  if not overflight_private.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select * into v_m from public.event_maint where id = 1;
  -- Only databases this role may connect to (all of them on Supabase): pg_database_size refuses the others.
  select sum(pg_database_size(d.oid)) into v_db from pg_database d where has_database_privilege(d.oid, 'CONNECT');
  select coalesce(sum(visits), 0) as visits, coalesce(sum(events), 0) as events into v_mis
  from overflight_private.event_missed where hour >= date_trunc('hour', now() - interval '23 hours');
  select sum(batches) as batches, sum(relayed) as relayed into v_bat
  from overflight_private.event_rate where minute >= now() - interval '1 hour';
  return jsonb_build_object(
    'at', (extract(epoch from clock_timestamp()) * 1000)::bigint,
    'dbBytes', v_db,
    'rawBytes', v_m.raw_bytes,
    'rawBudget', overflight_private.event_raw_budget(),
    'rawFrom', overflight_private.epoch_ms(v_m.raw_from),
    'cutAt', overflight_private.epoch_ms(v_m.cut_at),
    'partsAt', overflight_private.epoch_ms(v_m.parts_at),
    'partsError', v_m.parts_error,
    'maintAt', overflight_private.epoch_ms(v_m.last_at),
    'backupAt', overflight_private.epoch_ms(v_m.backup_at),
    'backupBytes', v_m.backup_bytes,
    'backupFetched', v_m.backup_fetched,
    'backupError', v_m.backup_error,
    'backupKey', exists (select 1 from overflight_private.worker_key),
    'missedVisits', v_mis.visits,
    'missedEvents', v_mis.events,
    'batches', v_bat.batches,
    'relayed', v_bat.relayed,
    'bufferAt', overflight_private.epoch_ms((select max(at) from overflight_private.event_buffer)));
end
$$;

-- ── Grants ──────────────────────────────────────────────────────────────────────────────────
revoke all on table overflight_private.event_missed, overflight_private.event_buffer from public, anon, authenticated;
revoke all on all functions in schema overflight_private from public, anon, authenticated;
revoke all on function public.log_events_many(text, jsonb) from public, anon, authenticated;
grant execute on function public.log_events_many(text, jsonb) to anon;
revoke all on function public.log_events(jsonb) from public;
grant execute on function public.log_events(jsonb) to anon, authenticated;
revoke all on function public.admin_health() from public, anon;
grant execute on function public.admin_health() to authenticated;
