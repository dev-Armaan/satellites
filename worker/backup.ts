/**
 * The nightly backup (owner, 2026-12-06: the Free plan keeps no copy the owner can download): every kept table, read
 * through the API with the Worker's key (supabase/migrations/0039_backup.sql), into the private R2 bucket BACKUPS.
 *
 * Why it is cut into pieces: what leaves the database counts against the Free plan's 5 GB a month, and the tables
 * come to ~34 MB as JSON, more each month. So a table is cut into a piece a day (by its day, hour or created_at; one
 * piece if it has none), and each piece is stored under the MD5 of its rows. The database lists the pieces and their
 * MD5s, and only a piece the bucket has no object of that name for is read: on a night, the day just rolled up, the
 * hours of today and yesterday, the all-time lists and the shares viewed, a few MB. Each night's manifest
 * (`nights/<UTC date>.json`) lists every piece of every table, so any night restores whole
 * (scripts/backup-restore.ts).
 *
 * The bucket holds two kinds of object:
 *   pieces/<table>/<period or all>.<md5>.jsonl.gz   a row a line, as JSON (to_jsonb), gzipped; rows and size in its
 *                                                   custom metadata, so one listing says what is there
 *   nights/<YYYY-MM-DD>.json                        the night's manifest
 * Once a night is written, nights past KEEP_NIGHTS go, then every piece no remaining night lists. A failed night
 * writes no manifest and removes nothing, so the last good nights stay. The result goes to the database either way
 * (backup_done), for the admin page's health line.
 */

/** The parts of an R2 bucket the backup uses. */
export interface BackupBucket {
  put(
    key: string,
    value: ArrayBuffer | string,
    options?: { httpMetadata?: { contentType?: string }; customMetadata?: Record<string, string> },
  ): Promise<unknown>
  get(key: string): Promise<{ text(): Promise<string> } | null>
  list(options: { prefix: string; cursor?: string; include?: 'customMetadata'[] }): Promise<{
    objects: { key: string; size: number; customMetadata?: Record<string, string> }[]
    truncated: boolean
    cursor?: string
  }>
  /** Up to 1,000 keys a call; a key that is not there is no error. */
  delete(keys: string[]): Promise<void>
}

/** The database, through the API, every call carrying the Worker's key. */
export interface BackupDb {
  json(fn: string, args: Record<string, unknown>): Promise<unknown>
  text(fn: string, args: Record<string, unknown>): Promise<string>
}

export interface TableInfo {
  table: string
  cols: { name: string; type: string }[]
  key: string[] | null
  /** The column whose UTC date names a row's piece (day, hour or created_at); null: one piece */
  cutBy: string | null
}

export interface Piece {
  /** 'YYYY-MM-DD' (UTC), or null for a table kept whole */
  period: string | null
  rows: number
  md5: string
  object: string
  /** The rows' JSON text, and the object, in bytes */
  size: number
  stored: number
}

export interface Manifest {
  format: 1
  night: string
  startedAt: string
  finishedAt: string
  tables: (TableInfo & { pieces: Piece[] })[]
}

export interface BackupReport {
  night: string
  tables: number
  pieces: number
  /** The night's data, as JSON text, and the part of it read from the database tonight */
  bytes: number
  fetched: number
  nightsRemoved: number
  piecesRemoved: number
}

/** The night's schedule, as wrangler.jsonc `triggers` writes it (worker/index.ts tells it from the minute's): 07:37 UTC,
 *  clear of the database's own jobs (:00, :17 and :47) and of the busiest hours. */
export const BACKUP_CRON = '37 7 * * *'
/** Nights kept. Pieces are shared between nights, so the bucket holds about one copy plus the days that changed. */
export const KEEP_NIGHTS = 30
const MD5_RE = /^[0-9a-f]{32}$/
const PERIOD_RE = /^\d{4}-\d{2}-\d{2}$/
const TABLE_RE = /^[a-z_]+\.[a-z0-9_]+$/

export const nightKey = (night: string) => `nights/${night}.json`
export const pieceKey = (table: string, period: string | null, md5: string) => `pieces/${table}/${period ?? 'all'}.${md5}.jsonl.gz`

/** The database answers through PostgREST: POST /rest/v1/rpc/<fn>, the Worker's key as p_key. */
export function supabaseDb(url: string, apikey: string, workerKey: string, fetchFn: typeof fetch = fetch): BackupDb {
  const call = async (fn: string, args: Record<string, unknown>, accept: string): Promise<Response> => {
    const res = await fetchFn(`${url}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: { apikey, authorization: `Bearer ${apikey}`, 'content-type': 'application/json', accept },
      body: JSON.stringify({ p_key: workerKey, ...args }),
      signal: AbortSignal.timeout(30_000),
    })
    if (!res.ok) throw new Error(`${fn}: HTTP ${res.status} ${(await res.text()).slice(0, 200)}`)
    return res
  }
  return {
    async json(fn, args) {
      const body = await (await call(fn, args, 'application/json')).text()
      return body ? JSON.parse(body) : null // a function returning void answers 204, empty
    },
    async text(fn, args) {
      // Asked as JSON, the text comes back as one JSON string. Production's PostgREST refuses text/plain for a function
      // that returns plain text (406 PGRST107: it serves that type only for a "text/plain" domain), which is how the
      // first night, 2026-12-12, failed. A raw answer is still read as it is.
      const res = await call(fn, args, 'application/json')
      return /json/.test(res.headers.get('content-type') ?? '') ? String(await res.json()) : res.text()
    },
  }
}

export async function gzip(text: string): Promise<ArrayBuffer> {
  return new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()
}

/** Every object under `prefix`, with its custom metadata. */
async function listAll(bucket: BackupBucket, prefix: string) {
  const out: { key: string; size: number; customMetadata?: Record<string, string> }[] = []
  let cursor: string | undefined
  do {
    const page = await bucket.list({ prefix, cursor, include: ['customMetadata'] })
    out.push(...page.objects)
    cursor = page.truncated ? page.cursor : undefined
  } while (cursor)
  return out
}

function parseTables(v: unknown): TableInfo[] {
  if (!Array.isArray(v)) throw new Error('backup_tables: not a list')
  return v.map((t) => {
    if (!t || typeof t.table !== 'string' || !TABLE_RE.test(t.table) || !Array.isArray(t.cols))
      throw new Error('backup_tables: bad table')
    const cutBy = typeof t.cutBy === 'string' ? t.cutBy : null
    return { table: t.table, cols: t.cols, key: Array.isArray(t.key) ? t.key : null, cutBy }
  })
}

function parsePieces(table: string, v: unknown): [string | null, number, string][] {
  if (!Array.isArray(v)) throw new Error(`backup_list ${table}: not a list`)
  return v.map((p) => {
    if (!Array.isArray(p) || !(p[0] === null || PERIOD_RE.test(p[0])) || typeof p[1] !== 'number' || !MD5_RE.test(p[2]))
      throw new Error(`backup_list ${table}: bad piece`)
    return [p[0], p[1], p[2]]
  })
}

/** One night's copy. Throws on any failure, before anything is removed. */
export async function runBackup(
  db: BackupDb,
  bucket: BackupBucket,
  now = new Date(),
  keepNights = KEEP_NIGHTS,
): Promise<BackupReport> {
  const night = now.toISOString().slice(0, 10)
  const startedAt = now.toISOString()
  const have = new Map((await listAll(bucket, 'pieces/')).map((o) => [o.key, o]))
  const tables: Manifest['tables'] = []
  let fetched = 0
  for (const info of parseTables(await db.json('backup_tables', {}))) {
    const pieces: Piece[] = []
    for (const [period, rows, md5] of parsePieces(info.table, await db.json('backup_list', { p_table: info.table }))) {
      const known = have.get(pieceKey(info.table, period, md5))
      const meta = known?.customMetadata
      if (known && meta?.rows && meta.size) {
        pieces.push({ period, rows: Number(meta.rows), md5, object: known.key, size: Number(meta.size), stored: known.size })
        continue
      }
      // Not in the bucket: read it. Its first line is the MD5 of the rows as read, which names it (the piece may have
      // changed since the list; then it is stored under its new name, and the next night finds it).
      const text = await db.text('backup_rows', { p_table: info.table, p_period: period })
      const nl = text.indexOf('\n')
      const sum = text.slice(0, nl)
      if (nl < 0 || !MD5_RE.test(sum)) throw new Error(`backup_rows ${info.table} ${period}: no md5`)
      const body = text.slice(nl + 1)
      const size = new TextEncoder().encode(body).byteLength
      const count = body ? body.split('\n').length : 0
      const gz = await gzip(body)
      const object = pieceKey(info.table, period, sum)
      const customMetadata = { rows: String(count), size: String(size) }
      await bucket.put(object, gz, { httpMetadata: { contentType: 'application/x-ndjson' }, customMetadata })
      have.set(object, { key: object, size: gz.byteLength, customMetadata })
      fetched += size
      pieces.push({ period, rows: count, md5: sum, object, size, stored: gz.byteLength })
    }
    tables.push({ ...info, pieces })
  }
  const manifest: Manifest = { format: 1, night, startedAt, finishedAt: new Date().toISOString(), tables }
  await bucket.put(nightKey(night), JSON.stringify(manifest), { httpMetadata: { contentType: 'application/json' } })

  // Keep the last nights, then the pieces they list. A manifest that cannot be read keeps every piece.
  const nights = (await listAll(bucket, 'nights/'))
    .map((o) => o.key)
    .filter((k) => /^nights\/\d{4}-\d{2}-\d{2}\.json$/.test(k))
    .sort()
  const gone = nights.slice(0, Math.max(0, nights.length - keepNights)).filter((k) => k !== nightKey(night))
  if (gone.length) await bucket.delete(gone)
  const listed = new Set<string>()
  let readable = true
  for (const k of nights.filter((k) => !gone.includes(k))) {
    try {
      const m = JSON.parse((await (await bucket.get(k))?.text()) ?? '') as Manifest
      for (const t of m.tables) for (const p of t.pieces) listed.add(p.object)
    } catch {
      readable = false
    }
  }
  const unlisted = readable ? [...have.keys()].filter((k) => !listed.has(k)) : []
  for (let i = 0; i < unlisted.length; i += 1000) await bucket.delete(unlisted.slice(i, i + 1000))

  const all = tables.flatMap((t) => t.pieces)
  return {
    night,
    tables: tables.length,
    pieces: all.length,
    bytes: all.reduce((n, p) => n + p.size, 0),
    fetched,
    nightsRemoved: gone.length,
    piecesRemoved: unlisted.length,
  }
}

/** The night's copy, and its result told to the database (for the health line), whatever happened. */
export async function backupNight(db: BackupDb, bucket: BackupBucket, now = new Date()): Promise<BackupReport | null> {
  try {
    const report = await runBackup(db, bucket, now)
    await db.json('backup_done', { p_report: report })
    return report
  } catch (err) {
    const error = String(err instanceof Error ? err.message : err).slice(0, 300)
    await db.json('backup_done', { p_report: { error } }).catch(() => {})
    throw err
  }
}
