-- 0039: a nightly copy of the kept tables, made by the Worker into a private R2 bucket (owner, 2026-12-06: step 6 of
-- keeping the project on Supabase's Free plan, which keeps no backups the owner can download).
--
-- Why this shape: the Worker can only reach the database the way the app does, through the API with the public key,
-- so these functions are callable by anon and answer only to the Worker's key: a random secret held as a Worker
-- secret (WORKER_DB_KEY), whose SHA-256 alone is stored here (worker_key), set by scripts/worker-key.sh. The Free plan
-- also caps what leaves the database at 5 GB a month, and the tables come to ~34 MB as JSON, more each month (shares
-- only grow). So the copy is cut into pieces a day each (a table with no day or hour column is one piece), each named
-- by the MD5 of its rows: the Worker asks for a piece only when the bucket has no piece of that name, which on a
-- night is the day rolled up, the hours of today and yesterday, the all-time lists and the shares viewed: a few MB.
-- Every night's manifest lists all the pieces, so any night restores whole (worker/backup.ts; restoring:
-- docs/SELF-HOSTING.md).
--
-- What is copied: every table of public and overflight_private, except the raw ones (events, event_sessions and
-- event_tab_days, promised gone within 48 hours: docs/PRIVACY.md, and their 6-hour counters event_rate), the stored
-- admin stats (recomputed hourly from the rest) and worker_key. A table a later migration adds is copied too, unless
-- it is added to backup_skip().
--
-- The functions (anon may call them; each refuses a wrong key with 42501, before reading anything):
--   backup_tables(key)                  the tables, with their columns, key and the column that cuts them (cutBy)
--   backup_list(key, table)             its pieces: [period, rows, md5], period 'YYYY-MM-DD' (UTC) or null for whole
--   backup_rows(key, table, period)     the piece: its md5 on the first line, then a row a line, as JSON (to_jsonb),
--                                       in the order the md5 was taken; the md5 is of the rows' text (row::text)
--   backup_done(key, report)            the night's result, kept in event_maint for the admin page's health line
-- Each is one statement on one table, well inside anon's 3 s statement timeout at today's sizes.
-- Idempotent: if not exists, create or replace.

-- ── The Worker's key ────────────────────────────────────────────────────────────────────────
-- One row; its hash only. The API never sees this schema.
create table if not exists overflight_private.worker_key (
  id     int primary key default 1 check (id = 1),
  hash   bytea not null check (octet_length(hash) = 32),
  set_at timestamptz not null default now()
);

create or replace function overflight_private.worker_key_ok(p_key text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(octet_length(p_key) between 32 and 200, false)
     and exists (select 1 from overflight_private.worker_key k where k.hash = sha256(convert_to(p_key, 'UTF8')))
$$;

-- ── The night's result, for the health line ─────────────────────────────────────────────────
alter table public.event_maint
  add column if not exists backup_at      timestamptz,
  add column if not exists backup_bytes   bigint,
  add column if not exists backup_fetched bigint,
  add column if not exists backup_error   text;

-- ── What is copied ──────────────────────────────────────────────────────────────────────────
create or replace function overflight_private.backup_skip()
returns text[]
language sql
immutable
as $$
  select array['public.events', 'public.event_sessions', 'public.event_tab_days', 'overflight_private.event_rate',
               'overflight_private.admin_stats_cache', 'overflight_private.worker_key']
$$;

-- Each copied table: its name, the column that cuts it into pieces (a date `day`, else a timestamptz `hour` or
-- `created_at`, by its UTC date; null: one piece) and the expression of a row's piece, its columns and its key.
create or replace function overflight_private.backup_set()
returns table (tbl text, rel regclass, cut_by name, period text, cols jsonb, key jsonb)
language sql
stable
set search_path = public
as $$
  select s.tbl, s.rel, s.cut_by,
         case when s.cut_by = 'day' then 'x.day::text'
              when s.cut_by is not null then format('(x.%I at time zone ''UTC'')::date::text', s.cut_by) end,
         s.cols, s.key
  from (
  select n.nspname || '.' || c.relname as tbl, c.oid::regclass as rel,
         (select a.attname
          from pg_attribute a
          where a.attrelid = c.oid and not a.attisdropped
            and (a.attname, a.atttypid) in (('day', 'date'::regtype), ('hour', 'timestamptz'::regtype),
                                            ('created_at', 'timestamptz'::regtype))
          order by array_position(array['day', 'hour', 'created_at']::name[], a.attname) limit 1) as cut_by,
         (select jsonb_agg(jsonb_build_object('name', a.attname, 'type', format_type(a.atttypid, a.atttypmod))
                           order by a.attnum)
          from pg_attribute a where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped) as cols,
         (select jsonb_agg(a.attname order by array_position(i.indkey::int2[], a.attnum))
          from pg_index i join pg_attribute a on a.attrelid = c.oid and a.attnum = any(i.indkey)
          where i.indrelid = c.oid and i.indisprimary) as key
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where c.relkind in ('r', 'p') and not c.relispartition and n.nspname in ('public', 'overflight_private')
    and n.nspname || '.' || c.relname <> all (overflight_private.backup_skip())
  ) s
$$;

create or replace function public.backup_tables(p_key text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not overflight_private.worker_key_ok(p_key) then raise exception 'not allowed' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('table', b.tbl, 'cols', b.cols, 'key', b.key,
                                                       'cutBy', b.cut_by) order by b.tbl), '[]'::jsonb)
          from overflight_private.backup_set() b);
end
$$;

create or replace function public.backup_list(p_key text, p_table text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  b   record;
  v   jsonb;
begin
  if not overflight_private.worker_key_ok(p_key) then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into b from overflight_private.backup_set() s where s.tbl = p_table;
  if not found then raise exception 'not a copied table' using errcode = '22023'; end if;
  execute format(
    'select coalesce(jsonb_agg(jsonb_build_array(p, n, h) order by p nulls first), ''[]''::jsonb) from (
       select %s as p, count(*) as n, md5(string_agg(x::text, E''\n'' order by x::text collate "C")) as h
       from %s x group by 1) q', coalesce(b.period, 'null::text'), b.rel)
    into v;
  return v;
end
$$;

create or replace function public.backup_rows(p_key text, p_table text, p_period text default null)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  b   record;
  v   text;
begin
  if not overflight_private.worker_key_ok(p_key) then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into b from overflight_private.backup_set() s where s.tbl = p_table;
  if not found then raise exception 'not a copied table' using errcode = '22023'; end if;
  -- The md5 and the rows from one read, so the piece is named by exactly what it holds.
  execute format(
    'select coalesce(md5(string_agg(t, E''\n'' order by t collate "C")), md5('''')) || E''\n''
            || coalesce(string_agg(j, E''\n'' order by t collate "C"), '''')
     from (select x::text as t, to_jsonb(x)::text as j from %s x where %s is not distinct from $1) q',
    b.rel, coalesce(b.period, 'null::text'))
    into v using p_period;
  return v;
end
$$;

create or replace function public.backup_done(p_key text, p_report jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not overflight_private.worker_key_ok(p_key) then raise exception 'not allowed' using errcode = '42501'; end if;
  if jsonb_typeof(p_report) is distinct from 'object' then
    raise exception 'invalid report' using errcode = '22023';
  end if;
  if p_report ? 'error' then
    update public.event_maint set backup_error = left(p_report ->> 'error', 300) where id = 1;
    return;
  end if;
  update public.event_maint set
    backup_at = now(),
    backup_bytes = overflight_private.jint(p_report, 'bytes', 0, 1e12),
    backup_fetched = overflight_private.jint(p_report, 'fetched', 0, 1e12),
    backup_error = null
  where id = 1;
end
$$;

-- ── The health line: admin_health (0038) with the night's result ────────────────────────────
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
    'maintAt', overflight_private.epoch_ms(v_m.last_at),
    'backupAt', overflight_private.epoch_ms(v_m.backup_at),
    'backupBytes', v_m.backup_bytes,
    'backupFetched', v_m.backup_fetched,
    'backupError', v_m.backup_error,
    'backupKey', exists (select 1 from overflight_private.worker_key));
end
$$;

-- ── Grants ──────────────────────────────────────────────────────────────────────────────────
revoke all on table overflight_private.worker_key from public, anon, authenticated;
revoke all on all functions in schema overflight_private from public, anon, authenticated;
revoke all on function public.backup_tables(text), public.backup_list(text, text),
  public.backup_rows(text, text, text), public.backup_done(text, jsonb) from public, anon, authenticated;
grant execute on function public.backup_tables(text), public.backup_list(text, text),
  public.backup_rows(text, text, text), public.backup_done(text, jsonb) to anon;
revoke all on function public.admin_health() from public, anon;
grant execute on function public.admin_health() to authenticated;
