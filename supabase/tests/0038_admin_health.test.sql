-- Checks for 0038_admin_health.sql. Run as begin; <0038>; <this file>; rollback.  Nothing survives.
-- Row writes only (a test admin, event_maint's one row), all rolled back. Quick: one row and the databases' sizes.

do $$
begin
  if has_function_privilege('anon', 'public.admin_health()', 'execute') then raise exception 'grants: anon can call admin_health'; end if;
  if not has_function_privilege('authenticated', 'public.admin_health()', 'execute') then
    raise exception 'grants: authenticated cannot call admin_health';
  end if;
end
$$;

-- Not an admin: refused.
set local role authenticated;
do $$
begin
  perform public.admin_health();
  raise exception 'a visitor got admin_health';
exception when insufficient_privilege then
  null;
end
$$;
reset role;

insert into overflight_private.admins (email) values ('test-admin@watched.invalid');
insert into auth.users (id, email, email_confirmed_at, is_anonymous) values
  ('00000000-0000-0000-0000-00000000a038', 'test-admin@watched.invalid', now(), false);
select set_config('request.jwt.claims', jsonb_build_object('role', 'authenticated', 'sub', '00000000-0000-0000-0000-00000000a038',
  'email', 'test-admin@watched.invalid')::text, true);
update public.event_maint set raw_bytes = 34775040, raw_from = '2026-12-10 03:00:01.5+00', cut_at = null,
  parts_at = '2026-12-12 03:47:00+00', parts_error = 'lock timeout', last_at = '2026-12-12 03:17:00+00' where id = 1;

set local role authenticated;
do $$
declare
  v jsonb := public.admin_health();
begin
  if (v -> 'rawBytes', v -> 'rawBudget', v -> 'rawFrom', v -> 'cutAt', v -> 'partsAt', v -> 'partsError', v -> 'maintAt')
     is distinct from ('34775040'::jsonb, to_jsonb(120 * 1024 * 1024), '1796871601500'::jsonb, 'null'::jsonb,
                       '1797047220000'::jsonb, '"lock timeout"'::jsonb, '1797045420000'::jsonb) then
    raise exception 'admin_health answered %', v;
  end if;
  if (v ->> 'dbBytes')::bigint < pg_database_size(current_database()) then raise exception 'dbBytes is %', v -> 'dbBytes'; end if;
  if abs((v ->> 'at')::bigint - extract(epoch from clock_timestamp()) * 1000) > 60000 then raise exception 'at is %', v -> 'at'; end if;
  raise notice '0038 checks passed';
end
$$;
reset role;
