/**
 * Get a night of the nightly backup (worker/backup.ts) out of R2, and turn it into SQL that loads it into a database.
 *
 *   CLOUDFLARE_ACCOUNT_ID=… CLOUDFLARE_API_TOKEN=… npx tsx scripts/backup-restore.ts fetch [YYYY-MM-DD] <dir>
 *       the night's manifest and every piece it lists, into <dir> (the latest night if none is named; the token needs
 *       R2 read on the account; BACKUP_BUCKET names another bucket than watched-backups)
 *   npx tsx scripts/backup-restore.ts sql <dir> > restore.sql
 *       one transaction: each piece's rows upserted on the table's key, then a check that every piece reads back with
 *       the MD5 the night recorded (it raises, and so rolls everything back, if one does not)
 *   psql "<connection string>" -v ON_ERROR_STOP=1 -f restore.sql
 *
 * Load it into a project whose migrations are applied (scripts/backend-migrate.sh) up to the night's: the rows are
 * named by column, and the check reads them as the night's tables had them. It upserts and never deletes, so a row the
 * project has that the night does not is kept, and its piece then fails the check. Why SQL and not a direct load: the
 * file can be read before it is run, and psql is all it needs. A piece is one statement, its rows in one JSON array
 * quoted with a dollar tag that does not occur in them.
 */
import { gunzipSync } from 'node:zlib'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { Manifest } from '../worker/backup.ts'

const IDENT_RE = /^[a-z_][a-z0-9_]*$/

/** A table or column name, quoted for SQL. Names come from the backup's manifest, so they are checked, not trusted. */
export function ident(name: string): string {
  const parts = name.split('.')
  if (parts.length > 2 || !parts.every((p) => IDENT_RE.test(p))) throw new Error(`not a plain name: ${name}`)
  return parts.map((p) => `"${p}"`).join('.')
}

/** A dollar-quoted literal whose tag does not occur in the text. */
export function dollar(text: string): string {
  for (let i = 0; ; i++) {
    const tag = `$r${i}$`
    if (!text.includes(tag)) return `${tag}${text}${tag}`
  }
}

/** The SQL for a night: `pieces` gives each piece's JSON Lines (unzipped), by its object key. */
export function restoreSql(m: Manifest, pieces: (object: string) => string): string {
  const out = [`-- Watched backup of ${m.night} (taken ${m.startedAt}), ${m.tables.length} tables.`, 'begin;', '']
  for (const t of m.tables) {
    const table = ident(t.table)
    const cols = t.cols.map((c) => ident(c.name))
    const key = (t.key ?? []).map(ident)
    const rest = cols.filter((c) => !key.includes(c))
    const conflict = !key.length
      ? ''
      : rest.length
        ? ` on conflict (${key.join(', ')}) do update set ${rest.map((c) => `${c} = excluded.${c}`).join(', ')}`
        : ` on conflict (${key.join(', ')}) do nothing`
    const rows = t.pieces.reduce((n, p) => n + p.rows, 0)
    out.push(`-- ${t.table}: ${rows} rows in ${t.pieces.length} piece${t.pieces.length === 1 ? '' : 's'}`)
    for (const p of t.pieces) {
      const lines = pieces(p.object).split('\n').filter(Boolean)
      if (lines.length !== p.rows) throw new Error(`${p.object}: ${lines.length} rows, the manifest says ${p.rows}`)
      out.push(
        `insert into ${table} (${cols.join(', ')}) select ${cols.join(', ')} from jsonb_populate_recordset(null::${table}, ` +
          `${dollar(`[${lines.join(',\n')}]`)}::jsonb)${conflict};`,
      )
    }
    out.push('')
  }
  // The check: each piece's MD5, over the rows' text in the order 0039's backup_list takes it.
  const checks = m.tables.flatMap((t) =>
    t.pieces.map((p) => {
      const day = `'${p.period}'::date`
      const where =
        p.period == null ? 'true' : t.cutBy === 'day' ? `x.day = ${day}` : `(x.${ident(t.cutBy ?? '')} at time zone 'UTC')::date = ${day}`
      const sum = `coalesce(md5(string_agg(x::text, E'\\n' order by x::text collate "C")), '')`
      return (
        `  if (select ${sum} from ${ident(t.table)} x where ${where}) <> '${p.md5}' then\n` +
        `    raise exception 'restored rows differ: ${t.table} ${p.period ?? '(whole)'}';\n  end if;`
      )
    }),
  )
  const done = `  raise notice 'every piece of ${m.night} restored exactly';`
  out.push('do $check$', 'begin', ...checks, done, 'end', '$check$;', '', 'commit;', '')
  return out.join('\n')
}

async function cf(path: string): Promise<Response> {
  const account = process.env.CLOUDFLARE_ACCOUNT_ID
  const token = process.env.CLOUDFLARE_API_TOKEN
  if (!account || !token) throw new Error('set CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN')
  const bucket = process.env.BACKUP_BUCKET || 'watched-backups'
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/r2/buckets/${bucket}/${path}`, {
    headers: { authorization: `Bearer ${token}` },
  })
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`)
  return res
}

const object = async (key: string) => Buffer.from(await (await cf(`objects/${encodeURIComponent(key)}`)).arrayBuffer())

async function latestNight(): Promise<string> {
  const nights: string[] = []
  let cursor = ''
  do {
    const after = cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''
    const page = (await (await cf(`objects?prefix=nights/&per_page=1000${after}`)).json()) as {
      result: { key: string }[]
      result_info?: { cursor?: string; is_truncated?: boolean }
    }
    for (const o of page.result) {
      const night = o.key.match(/^nights\/(\d{4}-\d{2}-\d{2})\.json$/)?.[1]
      if (night) nights.push(night)
    }
    cursor = page.result_info?.is_truncated ? (page.result_info.cursor ?? '') : ''
  } while (cursor)
  if (!nights.length) throw new Error('no nights in the bucket')
  return nights.sort().at(-1)!
}

async function main(argv: string[]) {
  const [cmd, ...args] = argv
  if (cmd === 'fetch' && (args.length === 1 || args.length === 2)) {
    const dir = args.at(-1)!
    const night = args.length === 2 ? args[0] : await latestNight()
    if (!/^\d{4}-\d{2}-\d{2}$/.test(night)) throw new Error(`not a night: ${night}`)
    const manifest = await object(`nights/${night}.json`)
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, 'manifest.json'), manifest)
    const m = JSON.parse(manifest.toString('utf8')) as Manifest
    let n = 0
    for (const t of m.tables)
      for (const p of t.pieces) {
        const path = join(dir, p.object)
        mkdirSync(dirname(path), { recursive: true })
        writeFileSync(path, await object(p.object))
        n++
      }
    console.error(`night ${night}: ${m.tables.length} tables, ${n} pieces in ${dir}`)
    return
  }
  if (cmd === 'sql' && args.length === 1) {
    const dir = args[0]
    const m = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')) as Manifest
    process.stdout.write(restoreSql(m, (o) => gunzipSync(readFileSync(join(dir, o))).toString('utf8')))
    return
  }
  console.error('usage: backup-restore.ts fetch [YYYY-MM-DD] <dir> | sql <dir>')
  process.exit(2)
}

if (process.argv[1]?.endsWith('backup-restore.ts')) {
  main(process.argv.slice(2)).catch((err: unknown) => {
    console.error(err instanceof Error ? err.message : err)
    process.exit(1)
  })
}
