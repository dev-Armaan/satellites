# Self-hosting

How to run your own copy of Watched: a static Vite app with a few small functions on a Cloudflare Worker, an
optional Supabase backend, and a GitHub Action that keeps the orbit catalog fresh.

## What works without a backend

Everything people come for works with **no Supabase project and no env vars**:

- the globe;
- the pass search;
- the archive photo search;
- pass replays.

With the Supabase variables unset:

- shares and usage stats switch off quietly;
- share links fall back to self-describing URLs, whose cards render from their own parameters;
- `/s/<id>` short links and the `/admin` page have nothing to read.

## 1. Supabase (optional)

1. Create a Supabase project. Note its **project ref** (the `<ref>` in `https://<ref>.supabase.co`).
2. Apply the migrations, in order. Every migration is idempotent.

   ```bash
   SUPABASE_PROJECT_REF=<ref> SUPABASE_ACCESS_TOKEN=<personal access token> scripts/backend-migrate.sh
   ```

   (Or paste each `supabase/migrations/*.sql` into the SQL editor, in order.)
   - The migrations enable `pgcrypto` and `pg_cron`. pg_cron runs the hourly event rollup and drops raw events after
     48 hours, or sooner once they pass their space budget (`event_raw_budget()`, 120 MB).
   - They create the `overflight_private` schema.
   - Browsers can only call RPC functions. No table is readable or writable directly.
3. Make yourself the admin of `/admin`. No admin is seeded by the migrations.

   ```bash
   SUPABASE_PROJECT_REF=<ref> SUPABASE_ACCESS_TOKEN=<token> scripts/backend-set-admin.sh you@example.com
   ```

   - Then sign in once at `https://<your site>/admin` with that address, using the emailed magic link or code.
   - Admin access needs a confirmed, non-anonymous Supabase Auth user whose email is on the list.
   - In Supabase **Authentication → URL Configuration**:
     - set the Site URL to your site;
     - add `https://<your site>/admin` to the redirect URLs.
4. Optional: check your project's SQL (each test runs inside a rolled-back transaction).

   ```bash
   SUPABASE_PROJECT_REF=<ref> scripts/backend-sql-test.sh
   ```

Every `scripts/backend-*.sh` script needs `SUPABASE_PROJECT_REF` and has no default, so none of them can point at
someone else's project by accident.

`scripts/backend-purge-dev.sh` **deletes data**. It also needs `--confirm <ref>`. Never run it against a project
holding real visitors' data.

## 2. Environment variables

Copy `.env.example` to `.env.local` for local development, and set the same names on your Cloudflare Worker
(section 3 says which are build variables and which the Worker reads).

| Variable | Where | What it does |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | build + functions | `https://<ref>.supabase.co`. Unset: the backend is off. |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | build + functions | The **publishable** key (`sb_publishable_…`). It ships to every browser, so never use a secret or `service_role` key. Unset: the backend is off. |
| `SITE_URL` | functions | Optional. The canonical origin for share pages and card URLs (`og:image`, canonical). Defaults to the request's own origin. |
| `VITE_SITE_ORIGIN` | build | The origin written into every page's canonical link and link-preview tags, and into the sitemap. Defaults to `https://www.watched.earth`, so set it to your own domain: a copy that leaves it tells search engines the official site is the real one. |

The functions also accept `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, which take precedence over the `VITE_`
names.

## 3. Deploy to Cloudflare Workers

`wrangler.jsonc` serves `dist/` as static files and runs `worker/index.ts` for `/`, `/s/*` and `/api/*`.
`worker/router.ts` holds the routes, and `public/_headers` the static files' headers.

1. Subscribe to Workers Paid. A share card takes far more than the free plan's 10 ms of CPU per request.
2. Create a Worker from the repository (Workers Builds). Build command `npm run build`; deploy command
   `npx wrangler deploy`.
3. Set the variables. The ones that name a database or a domain live in the dashboard, not in `wrangler.jsonc`
   (`keep_vars` stops a deploy from removing them):
   - **Build variables** (read by Vite): `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SITE_ORIGIN`.
   - **Variables** (read by the functions): `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `SITE_URL`.
   - **Secrets**: `CDSE_CLIENT_ID` and `CDSE_CLIENT_SECRET`, for the Landsat pan band (`api/pan.ts`). Without them,
     photos keep the 30 m layer.
4. Put your own domain in `PRODUCTION_HOSTS` in `wrangler.jsonc`. One Worker answers your domain and every preview
   URL, so the event relay writes only for those hosts, and every other host is marked `noindex`. Previews share
   whatever database you give the Worker.
5. Serve the Worker on your domain: a Worker route (`www.example.org/*`) on a proxied DNS record, or a Custom Domain.
6. Check what Cloudflare adds to a proxied domain's pages. **Web Analytics** may be on already (Web Analytics → your
   site → Manage site); it is cookieless. **JavaScript detections** adds a script and a `cf_clearance` cookie (kept up to a
   year) to every page. The free plan cannot turn it off, even with Bot Fight Mode off; Pro and above can. If your
   privacy notes promise no cookies, say so there, as Watched's do.

Locally, after `npm run build`, `npm run dev:worker` runs the Worker in Cloudflare's runtime. Put its variables in
`.dev.vars`.

With Workers Builds, a second trigger for every branch but `main` (deploy command `npx wrangler versions upload`)
gives each push a preview URL on `workers.dev`. Previews are marked `noindex` and write no usage events.

`vercel.json` is not a deployment: the site ran on Vercel until November 2026, and the file's one setting tells
Vercel's Git integration not to build this repository. A fork that never used Vercel can delete it.

### Usage telemetry

In-app usage events are only sent from the hosts listed in `PRODUCTION_HOSTS` in `src/lib/telemetry.ts`, which is
the official site by default. A fork therefore sends no usage events until you put your own domain in that list.

Nothing in the code points at the official site's database: with no env vars, the backend is simply off. The app
loads no analytics script of its own.

**Meteosat frames need the Worker.** EUMETSAT asks sites not to send each visitor's requests to its map service, so
the Worker fetches each Meteosat frame once, on a timer (`triggers.crons` in `wrangler.jsonc`: every minute, most
runs do nothing), keeps it about an hour and cuts every visitor's small picture from it
(`api/_lib/geoFill.ts`, `api/geo.ts`): the list of frames in a Workers KV namespace, the frame's tiles in an R2 bucket
(`worker/geoStore.ts` says why two stores). `wrangler.jsonc` names the namespace's binding (`GEO_FRAMES`) with the official site's namespace id, which no other
account can use: delete the `"id"` before your first `wrangler deploy`, which then creates a namespace for your
account, and write that namespace's id in its place (`npx wrangler kv namespace list` prints it). With no id, a
deploy takes the binding from the Worker's last uploaded version, and a branch that predates the cache leaves the
next deploy without one.

The bucket (`GEO_TILES`, named `watched-geo-tiles` in `wrangler.jsonc`) is yours to make before the first deploy: turn R2
on for your account in the dashboard (**Storage & databases > R2**; its first 10 GB are included, and the cache holds
under 1 GB), then

```bash
npx wrangler r2 bucket create watched-geo-tiles --location weur
npx wrangler r2 bucket lifecycle add watched-geo-tiles stray-tiles t/ --expire-days 1
```

The second command is the net under the fill: the fill deletes a frame's tiles itself when it is done with the frame
(R2 has no time to live), and the rule deletes any tile a day old that a failed run left behind. Without R2, remove
the `r2_buckets` line: the tiles are then kept in the KV namespace, with a time to live. That works, but KV's storage
bill counted about a day of expired tiles (12 GB for a cache of 0.63 GB, on the official site in November 2026),
which is why the official site moved them.

The fill writes an estimated half
a million tiles a month, whatever the traffic, against the million writes R2 includes (and Workers Paid includes for KV). Under `npm run dev`,
which has no timer and no store, the two endpoints answer 503 and the Meteosat rows say "No image just now". To see
them locally, run `npx wrangler dev --test-scheduled` after a build and start a
fill by hand: `curl "http://localhost:8787/__scheduled?cron=*+*+*+*+*"`. A frame is listed two minutes after that.

**The nightly backup needs the Worker too.** Supabase's free plan keeps no copy you can download, so once a night
(07:37 UTC, the second cron in `wrangler.jsonc`) the Worker copies every kept table into a private R2 bucket
(`BACKUPS`, named `watched-backups`; `worker/backup.ts`). Raw events and tabs are never copied. A table is cut into a
piece a day, each stored under the MD5 of its rows, and only pieces the bucket lacks are read: the first night reads
everything (about 34 MB for the official site in December 2026), later nights a few MB, which keeps it far inside
the free plan's 5 GB of database egress a month. Each night's manifest lists every piece, and the last 30 nights are
kept. The Worker reads the database through the API with the public key, so the backup's functions (migration 0039)
answer only to the Worker's own key. To turn it on, after the first deploy:

```bash
npx wrangler r2 bucket create watched-backups
scripts/worker-key.sh <project-ref>
```

The second command makes a random key, sets it as the Worker's secret `WORKER_DB_KEY`, and stores its hash in the
database; run it again to change the key. Run it right after a deploy: Cloudflare refuses a secret while a newer,
undeployed version (a branch preview) exists. Without the bucket, remove its `r2_buckets` entry; without the key, the
Worker copies nothing. The admin page's health line says when the last night ran and what it read.

To restore a night into a project whose migrations are applied (`scripts/backend-migrate.sh`, up to the night's):

```bash
CLOUDFLARE_ACCOUNT_ID=… CLOUDFLARE_API_TOKEN=… npx tsx scripts/backup-restore.ts fetch backup-dir
npx tsx scripts/backup-restore.ts sql backup-dir > restore.sql
psql "<connection string>" -v ON_ERROR_STOP=1 -f restore.sql
```

`fetch` takes the latest night unless you name one (`fetch 2026-12-13 backup-dir`); the token needs R2 read access.
The SQL upserts every row in one transaction and ends by checking each piece against its recorded MD5, so a restore
either matches the night exactly or changes nothing.

**Events wait in a Durable Object.** Each batch a tab sends goes to one Durable Object (`EVENTS`, class `EventBuffer`;
`worker/eventBuffer.ts`), which sends what waits to the database every 10 seconds in one call (`log_events_many`,
migration 0040): about 9,000 calls a day whatever the traffic, where every batch was a call of its own. While the
database is down, batches wait an hour at most. On a day busier than the database takes (6,000 events a minute), it
lets new visits in only while the last minute brought under 4,000 events, so the visits it keeps are whole, and it
counts the visits and events it turned away for the health line. It uses the same key as the backup: without
`WORKER_DB_KEY`, each batch goes straight to `log_events`, as it also does when the Durable Object cannot be reached.
The first deploy creates the class (the `migrations` list in `wrangler.jsonc`); a branch preview that would add it
fails until then, and a rollback cannot go back past that deploy. To go around the buffer without a deploy, set the
variable `EVENTS_DIRECT` to `1` in the Worker's settings (Settings, Variables and Secrets). On Workers Paid it costs
about ten cents a month at the official site's traffic (30,000 to 60,000 batches a day in December 2026): a request
per batch and per call, $0.15 a million past the million included; its time awake and its storage stay within what is
included.

Share cards render with satori and resvg (`api/_lib/ogRender.ts`). Workers run only WebAssembly bundled at deploy time,
so the Worker registers its bundled fonts and WebAssembly (`api/_lib/bundled.ts`), and `worker/harfbuzz.ts` starts
HarfBuzz without compiling anything at runtime.

## 4. The orbit catalog Action

`.github/workflows/catalog.yml` refreshes `public/data/catalog.json` and `catalog-names.json` from CelesTrak:

- It runs every 6 hours, and can also be started by hand.
- It commits the result to `main`.
- It uses only the built-in `GITHUB_TOKEN`, with `contents: write`.

GitHub disables scheduled workflows in forks until you enable Actions there. Please keep the schedule at least
2 hours apart: CelesTrak asks for that. To refresh by hand:

```bash
npm run data:celestrak
```

## 5. Textures and fonts

`public/textures` and `api/_fonts` are committed, so you don't need to rebuild them.

To regenerate them:
- `scripts/build-textures.py` needs the source maps listed in its header.
- `scripts/backend-fonts.py` needs `fonttools` and `node_modules`.

Licenses and the attribution each asset needs are listed in [`THIRD_PARTY_NOTICES.md`](../THIRD_PARTY_NOTICES.md).
