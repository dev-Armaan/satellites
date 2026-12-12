-- Checks for 0039_backup.sql. Run as begin; <0039>; <this file>; rollback.  Nothing survives.
-- Row writes only, all rolled back: a test key in worker_key (in place of any real one), rollup rows on days in 2099
-- (which live traffic never writes), event_maint's backup columns and a test admin. Quick: the pieces read are those
-- days', event_maint's one row and the table list.

insert into overflight_private.worker_key (id, hash) values (1, sha256(convert_to('test39-key-0123456789abcdefghijklmnop', 'UTF8')))
  on conflict (id) do update set hash = excluded.hash;
insert into public.event_days (day, type, dim, val, n) values
  ('2099-01-01', 'search', '', '', 7), ('2099-01-01', 'search', 'label', 'Q''s "place", Ünïcode', 3),
  ('2099-01-02', 'search', '', '', 2);
insert into public.event_hours (hour, searches, shares, active, timelapse) values
  ('2099-01-01 23:00+00', 5, 1, 4, 0), ('2099-01-02 00:00+00', 6, 0, 3, 1);

do $$
begin
  if not has_function_privilege('anon', 'public.backup_rows(text, text, text)', 'execute') then raise exception 'grants: anon cannot call backup_rows'; end if;
  if has_function_privilege('authenticated', 'public.backup_list(text, text)', 'execute') then raise exception 'grants: authenticated can call backup_list'; end if;
  if has_table_privilege('anon', 'overflight_private.worker_key', 'select') then raise exception 'grants: anon can read worker_key'; end if;
end
$$;

set local role anon;
do $$
declare
  k     constant text := 'test39-key-0123456789abcdefghijklmnop';
  v     jsonb;
  t     text;
  lines text[];
  piece jsonb;
begin
  -- ── A wrong key, a short key, no key: refused, by every function ────────────────────────
  begin perform public.backup_tables('test39-key-0123456789abcdefghijklmnoq'); raise exception 'a wrong key listed the tables';
  exception when insufficient_privilege then null; end;
  begin perform public.backup_list(null, 'public.event_days'); raise exception 'no key listed pieces';
  exception when insufficient_privilege then null; end;
  begin perform public.backup_rows('short', 'public.event_days', '2099-01-01'); raise exception 'a short key read rows';
  exception when insufficient_privilege then null; end;
  begin perform public.backup_done('', '{}'); raise exception 'no key reported a backup';
  exception when insufficient_privilege then null; end;

  -- ── The tables: the kept ones, never the raw ones, the stored stats or the key ──────────
  v := public.backup_tables(k);
  select array_agg(x ->> 'table') into lines from jsonb_array_elements(v) x;
  if not lines @> array['public.shares', 'public.event_days', 'public.event_hours', 'public.event_maint', 'overflight_private.admins'] then
    raise exception 'tables copied: %', lines;
  end if;
  if lines && array['public.events', 'public.event_sessions', 'public.event_tab_days', 'overflight_private.event_rate',
                    'overflight_private.admin_stats_cache', 'overflight_private.worker_key'] or exists (select 1 from unnest(lines) l where l like '%default' or l ~ '_p?[0-9]{8,10}$') then
    raise exception 'raw, derived or secret tables copied: %', lines;
  end if;
  if (select x -> 'key' from jsonb_array_elements(v) x where x ->> 'table' = 'public.event_days') <> '["day", "type", "dim", "val"]'
     or (select x -> 'cutBy' from jsonb_array_elements(v) x where x ->> 'table' = 'public.event_maint') <> 'null'
     or (select x ->> 'cutBy' from jsonb_array_elements(v) x where x ->> 'table' = 'public.shares') <> 'created_at'
     or (select x ->> 'cutBy' from jsonb_array_elements(v) x where x ->> 'table' = 'public.event_hours') <> 'hour' then
    raise exception 'table descriptions: %', v;
  end if;

  -- ── Pieces: a day each (an hour's by its UTC date), named by the md5 of their rows ──────
  v := public.backup_list(k, 'public.event_days');
  select x into piece from jsonb_array_elements(v) x where x ->> 0 = '2099-01-01';
  if piece ->> 1 <> '2' then raise exception 'piece 2099-01-01: %', piece; end if;
  t := public.backup_rows(k, 'public.event_days', '2099-01-01');
  lines := string_to_array(t, E'\n');
  if lines[1] <> piece ->> 2 or cardinality(lines) <> 3 then raise exception 'rows of 2099-01-01: %', t; end if;
  -- Each line is the row as JSON, and gives the row back exactly.
  if (select md5(string_agg(r::text, E'\n' order by r::text collate "C"))
      from unnest(lines[2:]) l, jsonb_populate_record(null::public.event_days, l::jsonb) r) <> lines[1] then
    raise exception 'rows do not round-trip: %', t;
  end if;
  if (select count(*) from jsonb_array_elements(v) x where x ->> 0 like '2099-%') <> 2 then raise exception 'pieces: %', v; end if;
  v := public.backup_list(k, 'public.event_hours');
  if (select x ->> 1 from jsonb_array_elements(v) x where x ->> 0 = '2099-01-01') <> '1'
     or (select x ->> 1 from jsonb_array_elements(v) x where x ->> 0 = '2099-01-02') <> '1' then
    raise exception 'hour pieces: %', v;
  end if;
  -- A table with no day or hour is one piece, period null.
  v := public.backup_list(k, 'public.event_maint');
  if jsonb_array_length(v) <> 1 or v -> 0 -> 0 <> 'null' or v -> 0 ->> 1 <> '1' then raise exception 'whole table: %', v; end if;
  t := public.backup_rows(k, 'public.event_maint', null);
  if split_part(t, E'\n', 1) <> v -> 0 ->> 2 then raise exception 'whole table rows: %', t; end if;
  -- An empty piece, and a table that is not copied.
  if public.backup_rows(k, 'public.event_days', '2099-12-31') <> md5('') || E'\n' then raise exception 'empty piece'; end if;
  begin perform public.backup_list(k, 'public.events'); raise exception 'raw events listed';
  exception when invalid_parameter_value then null; end;
  begin perform public.backup_rows(k, 'overflight_private.worker_key', null); raise exception 'the key read';
  exception when invalid_parameter_value then null; end;

  -- ── The night's result ──────────────────────────────────────────────────────────────────
  perform public.backup_done(k, '{"bytes": 34000000, "fetched": 2100000, "night": "2099-01-02"}');
  perform public.backup_done(k, '{"error": "R2 put failed"}');
end
$$;
reset role;

do $$
begin
  if (select (backup_at > now() - interval '1 minute', backup_bytes, backup_fetched, backup_error) from public.event_maint)
     is distinct from (true, 34000000::bigint, 2100000::bigint, 'R2 put failed'::text) then
    raise exception 'event_maint: %', (select row(backup_at, backup_bytes, backup_fetched, backup_error) from public.event_maint);
  end if;
end
$$;

-- ── The health line carries it ──────────────────────────────────────────────────────────────
insert into overflight_private.admins (email) values ('test-admin@watched.invalid') on conflict do nothing;
insert into auth.users (id, email, email_confirmed_at, is_anonymous) values
  ('00000000-0000-0000-0000-00000000a039', 'test-admin@watched.invalid', now(), false);
select set_config('request.jwt.claims', jsonb_build_object('role', 'authenticated', 'sub', '00000000-0000-0000-0000-00000000a039',
  'email', 'test-admin@watched.invalid')::text, true);
set local role authenticated;
do $$
declare
  v jsonb := public.admin_health();
begin
  if (v -> 'backupBytes', v -> 'backupFetched', v -> 'backupError', v -> 'backupKey') is distinct from
     ('34000000'::jsonb, '2100000'::jsonb, '"R2 put failed"'::jsonb, 'true'::jsonb) or v ->> 'backupAt' is null or v ->> 'dbBytes' is null then
    raise exception 'admin_health answered %', v;
  end if;
  raise notice '0039 checks passed';
end
$$;
reset role;
