-- Checks for 0036_log_events_tab_lock.sql. Run as begin; <0036>; <this file>; rollback. Nothing survives.
-- Two batches of a new tab, through log_events: the event_rate row they add to stays locked until the rollback, well
-- under a second, so a sixteenth of other tabs' batches wait that long.

do $$
declare
  v_sid text := 'check0036' || substr(md5(clock_timestamp()::text), 1, 12);
  v_def text := pg_get_functiondef('public.log_events(jsonb)'::regprocedure);
  v_n   int;
  v_m   int;
begin
  if v_def ~* 'on conflict \(sid\)' then raise exception 'log_events: still inserts a tab with on conflict (sid)'; end if;
  if v_def !~ 'pg_advisory_xact_lock\(36, hashtext\(v_sid\)\)' then raise exception 'log_events: no lock on a new tab'; end if;
  if v_def ~ 'v_ses\s+public\.event_sessions' then raise exception 'log_events: the tab is still held in the table''s row type'; end if;

  -- A new tab, then its second batch: one row, both events, its count of events.
  perform public.log_events(jsonb_build_object('sid', v_sid, 'ctx', '{"device":"phone","country":"ca","lang":"en"}'::jsonb,
    'events', '[{"type":"search","dt":0,"p":{"cell":"43.5,-80.5","label":"Waterloo, Ontario, Canada","country":"ca","source":"search"}}]'::jsonb));
  perform public.log_events(jsonb_build_object('sid', v_sid, 'ctx', '{"device":"phone","country":"ca","lang":"fr"}'::jsonb,
    'events', '[{"type":"search","dt":0,"p":{"cell":"43.5,-80.5","label":"Waterloo, Ontario, Canada","country":"ca","source":"retry"}}]'::jsonb));
  select count(*), max(n) into v_n, v_m from public.event_sessions where sid = v_sid;
  if v_n <> 1 then raise exception 'log_events: % rows for one tab', v_n; end if;
  if v_m <> 2 then raise exception 'log_events: the tab counts % events, not 2', v_m; end if;
  if (select lang from public.event_sessions where sid = v_sid) <> 'fr' then raise exception 'log_events: the second batch did not update the tab'; end if;
  select count(*) into v_n from public.events where sid = v_sid;
  if v_n <> 2 then raise exception 'log_events: % events stored, not 2', v_n; end if;
  raise notice '0036 checks passed';
end
$$;
