-- 0038: the admin page's health line (owner, 2026-12-06: step 3 of keeping the project on Supabase's Free plan).
--
-- Why: the Free plan caps the database at 500 MB, and nothing on the page said how close it was, whether the raw
-- tables' space budget (0037) had started dropping hours before their 48, or whether the job that keeps them had
-- failed. 0037 already records all of that in event_maint (event_partitions, at :17 and :47); the database's size is a
-- look at its files. admin_health answers with them, for the signed-in admin only, at any time: one row and the files'
-- sizes, never public.events, so the page can ask on every load and Refresh.
--
-- What it answers (times in ms, sizes in bytes; null where nothing is recorded yet)
--   at          the database's clock
--   dbBytes     every database on the server, as Supabase's usage page counts the plan's database size
--   rawBytes    raw events and tabs, partitions and indexes, at the last event_partitions run
--   rawBudget   event_raw_budget(): past it, the oldest hours go before their 48
--   rawFrom     the oldest raw event then
--   cutAt       when the budget last dropped hours before their 48 (null: never)
--   partsAt     the last event_partitions run, and partsError its error (null: none)
--   maintAt     the last maintain_events run (the rollups)
-- Not changed: everything else. Idempotent: create or replace.

-- A time as the page reads it, ms; null for none, and for event_maint's '-infinity' (a project never maintained).
create or replace function overflight_private.epoch_ms(t timestamptz)
returns bigint
language sql
immutable
as $$ select case when isfinite(t) then (extract(epoch from t) * 1000)::bigint end $$;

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
begin
  if not overflight_private.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select * into v_m from public.event_maint where id = 1;
  -- Only databases this role may connect to (all of them on Supabase): pg_database_size refuses the others.
  select sum(pg_database_size(d.oid)) into v_db from pg_database d where has_database_privilege(d.oid, 'CONNECT');
  return jsonb_build_object(
    'at', (extract(epoch from clock_timestamp()) * 1000)::bigint,
    'dbBytes', v_db,
    'rawBytes', v_m.raw_bytes,
    'rawBudget', overflight_private.event_raw_budget(),
    'rawFrom', overflight_private.epoch_ms(v_m.raw_from),
    'cutAt', overflight_private.epoch_ms(v_m.cut_at),
    'partsAt', overflight_private.epoch_ms(v_m.parts_at),
    'partsError', v_m.parts_error,
    'maintAt', overflight_private.epoch_ms(v_m.last_at));
end
$$;

revoke all on function overflight_private.epoch_ms(timestamptz) from public, anon, authenticated;
revoke all on function public.admin_health() from public, anon;
grant execute on function public.admin_health() to authenticated;
