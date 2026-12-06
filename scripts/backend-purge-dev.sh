#!/usr/bin/env bash
# ⚠️  DESTRUCTIVE: this script DELETES DATA from the database it points at. It cannot be undone.
# Never run it against a production database holding real people's shares and events.
# Tests and checks delete only the rows they created themselves, by exact id or a unique test marker
# (see backend-verify.sh, scripts/backend-sql-test.sh: rolled back).
#
# Remove development rows from a Watched database (Management API; see backend-migrate.sh).
# Both the project ref and a confirmation that repeats it are required:
#
#   SUPABASE_PROJECT_REF=<ref> scripts/backend-purge-dev.sh --confirm <ref>
#       rows written by ?sandbox=backend and backend-verify.sh, tagged by label ("… (sandbox)",
#       "Overflight sandbox", "Overflight verify"); nothing else is touched
#   SUPABASE_PROJECT_REF=<ref> scripts/backend-purge-dev.sh --confirm <ref> --all --yes
#       EVERYTHING (every share)
set -euo pipefail
REF="${SUPABASE_PROJECT_REF:-}"
if [[ -z "$REF" ]]; then echo "error: set SUPABASE_PROJECT_REF to your Supabase project ref (no default, so this never targets someone else's project)" >&2; exit 2; fi
if [[ "${1:-}" != "--confirm" || "${2:-}" != "$REF" ]]; then
  echo "refusing: this DELETES data from project $REF. Re-run with: --confirm $REF [--all --yes]" >&2; exit 2
fi
shift 2
AUTH=()
if [[ -n "${SUPABASE_ACCESS_TOKEN:-}" ]]; then AUTH=(-H "authorization: Bearer ${SUPABASE_ACCESS_TOKEN}"); fi

SQL="with s as (
  delete from public.shares where place_label like '% (sandbox)' or place_label = 'Overflight verify' returning 1
)
select (select count(*) from s) as shares_deleted;
select (select count(*) from public.shares) as shares_left;"

if [[ "${1:-}" == "--all" ]]; then
  if [[ "${2:-}" != "--yes" ]]; then echo "refusing: --all deletes every share; pass --all --yes" >&2; exit 2; fi
  SQL="truncate public.shares restart identity;
select (select count(*) from public.shares) as shares_left;"
fi

python3 -c 'import json,sys; sys.stdout.write(json.dumps({"query": sys.argv[1]}))' "$SQL" |
  curl -sS --fail-with-body -X POST "https://api.supabase.com/v1/projects/${REF}/database/query" \
    -H 'content-type: application/json' "${AUTH[@]}" --data-binary @-
echo
