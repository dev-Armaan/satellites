-- Checks for 0034_support_click_welcome.sql. Run as begin; <0034>; <this file>; rollback.  Nothing survives.
-- Pure function calls only: no rows are written and no table is touched.

do $$
declare
  r text;
  f text;
begin
  foreach r in array array['anon', 'authenticated'] loop
    if has_function_privilege(r, 'overflight_private.event_props(text, jsonb)', 'execute') then
      raise exception 'grants: % can call event_props', r;
    end if;
  end loop;
  -- every place, 0030's eight and the new two, keeps its from alone
  foreach f in array array['bar', 'share', 'results', 'about', 'timelapse', 'landing', 'computing', 'about_top', 'welcome', 'bar_early'] loop
    if overflight_private.event_props('support_click', jsonb_build_object('from', f, 'place', 'Dubai'))
       is distinct from jsonb_build_object('from', f) then
      raise exception 'event_props: support_click from % is not its from alone', f;
    end if;
  end loop;
  if overflight_private.event_props('support_click', '{"from": "banner"}') is not null
     or overflight_private.event_props('support_click', '{}') is not null then
    raise exception 'event_props: a support_click without a known from was kept';
  end if;
  -- the other events are untouched, the search legs (0031) included
  if overflight_private.event_props('results', '{"ms": 2800, "t_report": 1200, "t_hero": 900, "made_up": 5}')
     is distinct from '{"ms": 2800, "t_report": 1200, "t_hero": 900}'::jsonb then
    raise exception 'event_props: results changed';
  end if;
  if overflight_private.event_props('timelapse_open', '{"from": "viewer", "place": "Dubai"}') is distinct from '{"from": "viewer"}'::jsonb then
    raise exception 'event_props: timelapse_open changed';
  end if;
  if overflight_private.event_props('share_open', '{"kind": "summary", "from": "headline"}') is distinct from '{"kind": "summary", "from": "headline"}'::jsonb then
    raise exception 'event_props: share_open changed';
  end if;
  if overflight_private.event_props('search', '{"source": "surprise"}') ->> 'source' is distinct from 'surprise' then raise exception 'event_props: search changed'; end if;
  if overflight_private.event_props('about_open', '{}') is distinct from '{}'::jsonb then raise exception 'event_props: about_open changed'; end if;
  if overflight_private.event_props('made_up', '{}') is not null then raise exception 'event_props: an unknown type was kept'; end if;
  raise notice '0034 checks passed';
end
$$;
