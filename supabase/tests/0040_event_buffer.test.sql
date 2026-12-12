-- Checks for 0040_event_buffer.sql. Run as begin; <0040>; <this file>; rollback. Nothing survives.
-- Row writes only, all rolled back: a test key in worker_key (in place of any real one), a test buffer's row, the
-- test tabs' events, and the test tabs' rows of event_rate for this minute (the overall limit is reached by adding to
-- one of them). Those rows stay locked until the rollback, about a second, so the tabs that share them wait that long,
-- as with 0036's checks. Before 0040 is applied, live batches write this minute's rows with no count of batches (null,
-- which stays null: that minute is not counted in full), so the checks first give the test tabs' rows a count of 0.

insert into overflight_private.worker_key (id, hash) values (1, sha256(convert_to('test40-key-0123456789abcdefghijklmnop', 'UTF8')))
  on conflict (id) do update set hash = excluded.hash;

do $$
begin
  if not has_function_privilege('anon', 'public.log_events_many(text, jsonb)', 'execute') then raise exception 'grants: anon cannot call log_events_many'; end if;
  if not has_function_privilege('anon', 'public.log_events(jsonb)', 'execute') then raise exception 'grants: anon cannot call log_events'; end if;
  if has_function_privilege('anon', 'overflight_private.log_batch(jsonb, bigint, boolean)', 'execute') then raise exception 'grants: anon can call log_batch'; end if;
  if has_table_privilege('anon', 'overflight_private.event_missed', 'select') then raise exception 'grants: anon can read event_missed'; end if;
  if has_table_privilege('anon', 'overflight_private.event_buffer', 'select') then raise exception 'grants: anon can read event_buffer'; end if;
end
$$;

-- The calls are anon's, as the Worker's are; what they stored is read as the owner (anon reads no table).
do $$
declare
  k     constant text := 'test40-key-0123456789abcdefghijklmnop';
  buf   constant text := 'check0040-' || substr(md5(clock_timestamp()::text), 1, 12);
  s1    constant text := 'check0040a' || substr(md5(clock_timestamp()::text), 1, 12);
  b1    jsonb := jsonb_build_object('sid', s1, 'ctx', '{"device":"phone","country":"ca","lang":"en"}'::jsonb,
                   'events', '[{"type":"view","dt":0,"p":{"entry":"landing"}},{"type":"search","dt":2000,"p":{"cell":"43.5,-80.5","label":"Waterloo, Ontario, Canada","country":"ca","source":"search"}}]'::jsonb);
  b2    jsonb := jsonb_build_object('sid', s1, 'ctx', '{"device":"phone","country":"ca","lang":"fr"}'::jsonb,
                   'events', '[{"type":"search","dt":0,"p":{"cell":"43.5,-80.5","label":"Waterloo, Ontario, Canada","country":"ca","source":"retry"}}]'::jsonb);
  r     jsonb;
  v_n   int;
  v_age numeric;
begin
  update overflight_private.event_rate set batches = coalesce(batches, 0), relayed = coalesce(relayed, 0)
  where minute = date_trunc('minute', now()) and shard = hashtext(s1) & 15;
  set local role anon;
  -- ── The key ───────────────────────────────────────────────────────────────────────────────
  begin perform public.log_events_many('test40-key-0123456789abcdefghijklmnoq', jsonb_build_object('buffer', buf, 'entries', '[]'::jsonb));
    raise exception 'a wrong key flushed';
  exception when insufficient_privilege then null; end;
  begin perform public.log_events_many(k, '{"buffer": "x", "entries": []}'); raise exception 'a bad buffer id flushed';
  exception when invalid_parameter_value then null; end;

  -- ── A flush: two batches of a new tab, a batch that is not one, what the buffer turned away ─
  r := public.log_events_many(k, jsonb_build_object('buffer', buf, 'entries', jsonb_build_array(
    jsonb_build_array(1, 9000, b1),
    jsonb_build_array(2, 0, '{"sid": "short", "events": []}'::jsonb),
    jsonb_build_array(3, 1000, b2),
    jsonb_build_array(4, 0, '{"missed": {"visits": 2, "events": 5}}'::jsonb))));
  reset role;
  if r <> '{"stored": 3, "batches": 2, "refused": 0, "invalid": 1, "repeats": 0, "last": 4}'::jsonb then
    raise exception 'log_events_many: %', r;
  end if;
  select count(*) into v_n from public.events where sid = s1;
  if v_n <> 3 then raise exception 'log_events_many: % events stored, not 3', v_n; end if;
  if (select n from public.event_sessions where sid = s1) <> 3 then raise exception 'log_events_many: the tab does not count 3 events'; end if;
  if (select lang from public.event_sessions where sid = s1) <> 'fr' then raise exception 'log_events_many: batches out of order'; end if;
  -- Dated back by the buffer's wait and the event's own dt: the search 9 + 2 s, the view 9 s.
  select extract(epoch from now() - created_at) into v_age from public.events where sid = s1 and type = 'search' and props ->> 'source' = 'search';
  if v_age <> 11 then raise exception 'log_events_many: the search is dated % s back, not 11', v_age; end if;
  select extract(epoch from now() - created_at) into v_age from public.events where sid = s1 and type = 'view';
  if v_age <> 9 then raise exception 'log_events_many: the view is dated % s back, not 9', v_age; end if;

  -- ── The same entries again (the answer was lost): nothing stored twice ───────────────────
  set local role anon;
  r := public.log_events_many(k, jsonb_build_object('buffer', buf, 'entries', jsonb_build_array(
    jsonb_build_array(3, 1000, b2), jsonb_build_array(4, 0, '{"missed": {"visits": 2, "events": 5}}'::jsonb),
    jsonb_build_array(5, 700000, b2))));
  reset role;
  if r ->> 'repeats' <> '2' or r ->> 'stored' <> '1' or r ->> 'last' <> '5' then raise exception 'log_events_many, repeated: %', r; end if;
  select count(*) into v_n from public.events where sid = s1;
  if v_n <> 4 then raise exception 'log_events_many, repeated: % events, not 4', v_n; end if;
  -- A wait past 10 minutes dates the event 10 minutes back, no more (the hourly rollups close an hour 15 minutes on).
  select max(extract(epoch from now() - created_at)) into v_age from public.events where sid = s1;
  if v_age <> 600 then raise exception 'log_events_many: an event is dated % s back, not 600', v_age; end if;
end
$$;
reset role;

-- ── The overall limit: refusals are counted, a new tab's as a visit ──────────────────────────
-- 6000 more events this minute, in the test tabs' own event_rate rows (seen only inside this transaction).
do $$
declare
  k   constant text := 'test40-key-0123456789abcdefghijklmnop';
  s2  constant text := 'check0040b' || substr(md5(clock_timestamp()::text), 1, 12);
  s3  constant text := 'check0040c' || substr(md5(clock_timestamp()::text), 1, 12);
  v0  record;
  v1  record;
  r   jsonb;
begin
  select coalesce(sum(visits), 0) as visits, coalesce(sum(events), 0) as events into v0
  from overflight_private.event_missed where hour = date_trunc('hour', now());
  insert into overflight_private.event_rate as x (minute, shard, n) values (date_trunc('minute', now()), hashtext(s2) & 15, 6000)
  on conflict (minute, shard) do update set n = x.n + excluded.n;

  set local role anon;
  r := public.log_events_many(k, jsonb_build_object('buffer', 'check0040-limit', 'entries', jsonb_build_array(
    jsonb_build_array(1, 0, jsonb_build_object('sid', s2, 'events', '[{"type":"view","p":{"entry":"landing"}},{"type":"view","p":{"entry":"landing"}}]'::jsonb)))));
  if r ->> 'refused' <> '1' or r ->> 'stored' <> '0' then raise exception 'over the limit, log_events_many: %', r; end if;
  perform public.log_events(jsonb_build_object('sid', s3, 'events', '[{"type":"view","p":{"entry":"landing"}}]'::jsonb));
  reset role;

  select coalesce(sum(visits), 0) as visits, coalesce(sum(events), 0) as events into v1
  from overflight_private.event_missed where hour = date_trunc('hour', now());
  if v1.visits - v0.visits <> 2 or v1.events - v0.events <> 3 then
    raise exception 'missed: % visits and % events counted, not 2 and 3 (two new tabs, of 2 events and 1)',
      v1.visits - v0.visits, v1.events - v0.events;
  end if;
  if exists (select 1 from public.events where sid in (s2, s3)) then raise exception 'over the limit: events stored'; end if;
  update overflight_private.event_rate set n = n - 6000 where minute = date_trunc('minute', now()) and shard = hashtext(s2) & 15;
end
$$;

-- ── log_events as before: a bad batch is refused, a good one counted as not relayed ──────────
do $$
declare
  s4 constant text := 'check0040d' || substr(md5(clock_timestamp()::text), 1, 12);
  v0 record;
  v1 record;
begin
  begin perform public.log_events('{"sid": "short", "events": []}'); raise exception 'log_events took a bad batch';
  exception when invalid_parameter_value then null; end;
  update overflight_private.event_rate set batches = coalesce(batches, 0), relayed = coalesce(relayed, 0)
  where minute = date_trunc('minute', now()) and shard = hashtext(s4) & 15;
  select coalesce(sum(batches), 0) as b, coalesce(sum(relayed), 0) as r into v0
  from overflight_private.event_rate where minute = date_trunc('minute', now()) and shard = hashtext(s4) & 15;
  perform public.log_events(jsonb_build_object('sid', s4, 'events', '[{"type":"view","p":{"entry":"landing"}}]'::jsonb));
  select coalesce(sum(batches), 0) as b, coalesce(sum(relayed), 0) as r into v1
  from overflight_private.event_rate where minute = date_trunc('minute', now()) and shard = hashtext(s4) & 15;
  if v1.b - v0.b <> 1 or v1.r - v0.r <> 0 then raise exception 'log_events: counted % batches, % relayed', v1.b - v0.b, v1.r - v0.r; end if;
end
$$;

-- ── The health line ─────────────────────────────────────────────────────────────────────────
insert into overflight_private.admins (email) values ('test-admin@watched.invalid') on conflict do nothing;
insert into auth.users (id, email, email_confirmed_at, is_anonymous) values
  ('00000000-0000-0000-0000-00000000a040', 'test-admin@watched.invalid', now(), false);
select set_config('request.jwt.claims', jsonb_build_object('role', 'authenticated', 'sub', '00000000-0000-0000-0000-00000000a040',
  'email', 'test-admin@watched.invalid')::text, true);
set local role authenticated;
do $$
declare
  h jsonb := public.admin_health();
begin
  if not (h ? 'missedVisits' and h ? 'missedEvents' and h ? 'batches' and h ? 'relayed' and h ? 'bufferAt' and h ? 'backupAt') then
    raise exception 'admin_health: %', h;
  end if;
  if (h ->> 'missedVisits')::int < 4 or (h ->> 'relayed')::int < 3 then raise exception 'admin_health: %', h; end if;
  if (h ->> 'bufferAt') is null then raise exception 'admin_health: no buffer time'; end if;
  raise notice '0040 checks passed';
end
$$;
reset role;
