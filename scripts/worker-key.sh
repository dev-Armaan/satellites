#!/usr/bin/env bash
# Give the Worker its key to the database (supabase/migrations/0039_backup.sql): a new random key, set as the Worker's
# secret WORKER_DB_KEY, and its SHA-256 stored in overflight_private.worker_key. Run it again to change the key: the old
# one stops working at once.
#
#   scripts/worker-key.sh <project-ref>
#
# Needs wrangler's Cloudflare login (or CLOUDFLARE_API_TOKEN) and the Management API's (the session's proxy, or
# SUPABASE_ACCESS_TOKEN: scripts/backend-sql.sh). Run it when the Worker's latest version is the one deployed (right
# after a deploy of main): Cloudflare refuses a secret while a newer version, a branch's preview, is uploaded but not
# deployed. The key is never printed or written to disk; only its hash reaches the database.
set -euo pipefail
cd "$(dirname "$0")/.."

REF="${1:-}"
if [[ ! "$REF" =~ ^[a-z]{20}$ ]]; then echo "usage: scripts/worker-key.sh <project-ref>" >&2; exit 2; fi

KEY="$(openssl rand -base64 48 | tr '+/' '-_' | tr -d '=\n')"
HASH="$(printf '%s' "$KEY" | sha256sum | cut -c1-64)"
printf '%s' "$KEY" | npx wrangler secret put WORKER_DB_KEY >/dev/null
unset KEY
echo "→ secret WORKER_DB_KEY set on the Worker; storing its hash in project ${REF}"
scripts/backend-sql.sh "$REF" -c "insert into overflight_private.worker_key (id, hash) values (1, decode('${HASH}', 'hex'))
  on conflict (id) do update set hash = excluded.hash, set_at = now();
select set_at from overflight_private.worker_key;"
