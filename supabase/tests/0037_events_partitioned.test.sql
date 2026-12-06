-- Checks for 0037_events_partitioned.sql. Run as begin; <0037>; <this file>; rollback. Nothing survives, but the
-- migration holds the raw tables for the whole run, so event logging waits for it (a few seconds): run it once, at a
-- quiet minute away from :00, :17 and :47.

do $$
declare
  t      text;
  v_sid  text := 'check0037' || substr(md5(clock_timestamp()::text), 1, 12);
  v_day  date := (now() at time zone overflight_private.admin_tz())::date;
  v_n    int;
  v_raw  bigint;
begin
  -- 1. Partitioned, with row security on, every partition in overflight_private, and a default partition each.
  foreach t in array array['events', 'event_sessions', 'event_tab_days'] loop
    if (select relkind from pg_class where oid = ('public.' || t)::regclass) <> 'p' then raise exception '%: not partitioned', t; end if;
    if not (select relrowsecurity from pg_class where oid = ('public.' || t)::regclass) then raise exception '%: row security off', t; end if;
    if exists (select 1 from pg_inherits i join pg_class c on c.oid = i.inhrelid
               where i.inhparent = ('public.' || t)::regclass and c.relnamespace <> 'overflight_private'::regnamespace) then
      raise exception '%: a partition outside overflight_private', t;
    end if;
    if to_regclass('overflight_private.' || t || '_default') is null then raise exception '%: no default partition', t; end if;
  end loop;

  -- 2. The API's roles reach no raw table and no partition.
  if exists (select 1 from pg_class c cross join unnest(array['anon', 'authenticated']) as r(role)
             where (c.oid in ('public.events'::regclass, 'public.event_sessions'::regclass, 'public.event_tab_days'::regclass)
                    or c.oid in (select i.inhrelid from pg_inherits i where i.inhparent in
                                 ('public.events'::regclass, 'public.event_sessions'::regclass, 'public.event_tab_days'::regclass)))
               and (has_table_privilege(r.role, c.oid, 'select') or has_table_privilege(r.role, c.oid, 'insert'))) then
    raise exception 'an API role can read or write a raw table';
  end if;

  -- 3. Partitions from this hour to six ahead; tab stages through tomorrow; the id sequence belongs to the new table.
  if (select max(hi::timestamptz) from overflight_private.event_parts('public.events') where hi is not null)
     < date_trunc('hour', now()) + interval '7 hours' then raise exception 'events: no partitions six hours ahead'; end if;
  if (select max(hi::timestamptz) from overflight_private.event_parts('public.event_sessions') where hi is not null)
     < date_trunc('hour', now()) + interval '7 hours' then raise exception 'tabs: no partitions six hours ahead'; end if;
  if (select max(hi::date) from overflight_private.event_parts('public.event_tab_days') where hi is not null) < v_day + 2 then
    raise exception 'tab stages: no partition for tomorrow';
  end if;
  if not exists (select 1 from pg_depend where objid = 'public.events_id_seq'::regclass and refobjid = 'public.events'::regclass
                 and deptype = 'a') then raise exception 'events_id_seq: not owned by the new events'; end if;
  if (select count(*) from public.events) = 0 then raise exception 'events: the copy is empty'; end if;

  -- 4. log_events (0036's): a new tab and its second batch land in this hour's partitions, not the defaults.
  perform public.log_events(jsonb_build_object('sid', v_sid, 'ctx', '{"device":"phone","country":"ca"}'::jsonb,
    'events', '[{"type":"search","dt":0,"p":{"cell":"43.5,-80.5","label":"Waterloo, Ontario, Canada","country":"ca","source":"search"}}]'::jsonb));
  perform public.log_events(jsonb_build_object('sid', v_sid, 'ctx', '{"device":"phone","country":"ca"}'::jsonb,
    'events', '[{"type":"search","dt":0,"p":{"cell":"43.5,-80.5","label":"Waterloo, Ontario, Canada","country":"ca","source":"retry"}}]'::jsonb));
  if (select count(*) from public.event_sessions where sid = v_sid) <> 1
     or (select n from public.event_sessions where sid = v_sid) <> 2
     or (select count(*) from public.events where sid = v_sid) <> 2 then
    raise exception 'log_events: the new tab was not stored as one row with two events';
  end if;
  if exists (select 1 from overflight_private.events_default where sid = v_sid)
     or exists (select 1 from overflight_private.event_sessions_default where sid = v_sid) then
    raise exception 'log_events: this hour''s rows went to a default partition';
  end if;

  -- 5. The rollups read the new tables: an hour's aggregates, and a tab's stages merging on (sid, day).
  perform count(*) from overflight_private.event_hour_aggregates(date_trunc('hour', now()) - interval '1 hour', date_trunc('hour', now()));
  insert into public.event_tab_days as d (sid, day, stages) values (v_sid, v_day, 2), (v_sid || 'x', v_day, 1)
  on conflict (sid, day) do update set stages = d.stages | excluded.stages;
  insert into public.event_tab_days as d (sid, day, stages) values (v_sid, v_day, 4)
  on conflict (sid, day) do update set stages = d.stages | excluded.stages;
  if (select stages from public.event_tab_days where sid = v_sid and day = v_day) <> 6 then raise exception 'tab stages: not merged'; end if;
  if pg_get_functiondef('overflight_private.maintain_events()'::regprocedure) ~ 'delete from public\.(events|event_sessions|event_tab_days)' then
    raise exception 'maintain_events: still deletes raw rows';
  end if;

  -- 6. event_partitions: runs (its drops are rolled back with the rest) and records the health line's state.
  perform overflight_private.event_partitions();
  select raw_bytes into v_raw from public.event_maint where id = 1;
  if v_raw is null or (select parts_at from public.event_maint where id = 1) is null then
    raise exception 'event_partitions: no state recorded';
  end if;
  if (select parts_error from public.event_maint where id = 1) is not null then raise exception 'event_partitions: an error is recorded'; end if;
  if not exists (select 1 from cron.job where jobname = 'watched-events-partitions' and schedule = '47 * * * *') then
    raise exception 'cron: watched-events-partitions is not scheduled';
  end if;
  raise notice '0037 checks passed: raw events and tabs take %, from %', pg_size_pretty(v_raw), (select raw_from from public.event_maint);
end
$$;
