-- Checks for 0041_lead_photo_time.sql. Run as begin; <0041>; <this file>; rollback.  Nothing survives.
-- Row writes only: one test tab and two results events on an Eastern day in 2001, read back by event_dist_counts alone.

do $$
begin
  if has_function_privilege('anon', 'overflight_private.search_leg_keys()', 'execute')
     or has_function_privilege('authenticated', 'overflight_private.search_leg_keys()', 'execute') then
    raise exception 'grants: search_leg_keys is open';
  end if;
  if overflight_private.event_props('results', '{"ms": 2810, "t_hero": 250, "e_archive": 930, "e_photo": 2140, "ahead": 5, "e_other": 1}')
     is distinct from '{"ms": 2810, "t_hero": 250, "e_archive": 930, "e_photo": 2140, "ahead": 5}'::jsonb then
    raise exception 'event_props: results legs changed or e_photo was dropped';
  end if;
  if overflight_private.event_props('results', '{"ms": 100, "e_photo": -1}') is distinct from '{"ms": 100}'::jsonb then
    raise exception 'event_props: an e_photo out of range was kept';
  end if;
end
$$;

insert into public.event_sessions (sid, first_at, last_at, device) values
  ('test41_sid_aaaaaaaaaaaaaa', '2001-03-04 10:00 America/New_York', '2001-03-04 12:00 America/New_York', 'phone');
insert into public.events (created_at, sid, type, props) values
  ('2001-03-04 10:00 America/New_York', 'test41_sid_aaaaaaaaaaaaaa', 'results', '{"ms": 2810, "e_photo": 2140}'),
  ('2001-03-04 10:30 America/New_York', 'test41_sid_aaaaaaaaaaaaaa', 'results', '{"ms": 2810, "e_photo": 2060}');

do $$
declare
  got jsonb;
begin
  select jsonb_object_agg(c.v::text, c.n) into got
  from overflight_private.event_dist_counts('2001-03-04 00:00 America/New_York', '2001-03-05 00:00 America/New_York') c
  where c.metric = 'results.e_photo';
  if got is distinct from '{"2100": 2}'::jsonb then raise exception 'event_dist_counts: e_photo is %', got; end if;
  raise notice '0041 checks passed';
end
$$;
