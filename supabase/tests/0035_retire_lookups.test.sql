-- Checks for 0035_retire_lookups.sql. Run as begin; <0035>; <this file>; rollback.  Nothing survives.
-- Catalog reads and two calls of the no-op record_lookup only: no row is written, and maintain_events is not run here
-- (on production it would hold the cleanup's locks for the whole check; run it on a local copy instead).

do $$
declare
  t text;
  v_def text;
begin
  foreach t in array array['public.lookups', 'public.lookup_cells', 'public.lookup_days', 'public.stats_cache'] loop
    if to_regclass(t) is not null then raise exception 'drop: % is still there', t; end if;
  end loop;
  if to_regprocedure('public.get_stats()') is not null then raise exception 'drop: get_stats is still there'; end if;
  if to_regprocedure('overflight_private.compute_stats()') is not null then raise exception 'drop: compute_stats is still there'; end if;

  -- record_lookup answers an old tab's call, any call, and stores nothing
  if to_regprocedure('public.record_lookup(double precision, double precision, text, text)') is null then
    raise exception 'record_lookup: gone, an old tab''s call would fail';
  end if;
  if not has_function_privilege('anon', 'public.record_lookup(double precision, double precision, text, text)', 'execute') then
    raise exception 'record_lookup: anon can no longer call it';
  end if;
  perform public.record_lookup(43.4723, -80.5449, 'ca', 'Waterloo');
  perform public.record_lookup(91, 0);   -- refused with 22023 before 0035; now ignored like any other

  -- maintain_events no longer touches the lookups, and still prunes events and tabs
  v_def := pg_get_functiondef('overflight_private.maintain_events()'::regprocedure);
  if v_def ~ 'lookup' then raise exception 'maintain_events: still mentions the lookups'; end if;
  if v_def !~ 'delete from public\.events' or v_def !~ 'delete from public\.event_sessions' then
    raise exception 'maintain_events: lost the events or tabs prune';
  end if;
  raise notice '0035 checks passed';
end
$$;
