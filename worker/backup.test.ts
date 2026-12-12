import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { BACKUP_CRON, backupNight, gzip, nightKey, pieceKey, runBackup, supabaseDb, type BackupBucket, type BackupDb, type Manifest } from './backup.ts'

/** A database of tables cut into pieces, answering as 0039's functions do (md5 over each row's text, sorted). */
function fakeDb(tables: Record<string, { cut: boolean; rows: { period: string | null; row: Record<string, unknown> }[] }>) {
  const calls: string[] = []
  const done: unknown[] = []
  const text = (r: Record<string, unknown>) => JSON.stringify(r)
  const piece = (t: string, period: string | null) => tables[t].rows.filter((r) => r.period === period).map((r) => text(r.row)).sort()
  const md5 = (lines: string[]) => createHash('md5').update(lines.join('\n')).digest('hex')
  const db: BackupDb = {
    async json(fn, args) {
      calls.push(`${fn}${args.p_table ? ` ${args.p_table}` : ''}`)
      if (fn === 'backup_tables') return Object.entries(tables).map(([table, t]) => ({ table, cols: [{ name: 'x', type: 'text' }], key: ['x'], cutBy: t.cut ? 'day' : null }))
      if (fn === 'backup_list') {
        const t = String(args.p_table)
        const periods = [...new Set(tables[t].rows.map((r) => r.period))]
        return periods.map((p) => [p, piece(t, p).length, md5(piece(t, p))])
      }
      if (fn === 'backup_done') return done.push(args.p_report), null
      throw new Error(fn)
    },
    async text(fn, args) {
      calls.push(`${fn} ${args.p_table} ${args.p_period}`)
      const lines = piece(String(args.p_table), (args.p_period as string | null) ?? null)
      return `${md5(lines)}\n${lines.join('\n')}`
    },
  }
  return { db, calls, done }
}

function memBucket() {
  const objects = new Map<string, { body: ArrayBuffer | string; meta?: Record<string, string> }>()
  const bucket: BackupBucket = {
    async put(key, value, options) {
      objects.set(key, { body: value, meta: options?.customMetadata })
    },
    async get(key) {
      const o = objects.get(key)
      return o ? { text: async () => (typeof o.body === 'string' ? o.body : new TextDecoder().decode(o.body)) } : null
    },
    async list({ prefix, cursor }) {
      // Pages of two, to exercise the cursor.
      const keys = [...objects.keys()].filter((k) => k.startsWith(prefix)).sort()
      const from = cursor ? Number(cursor) : 0
      const page = keys.slice(from, from + 2)
      const size = (k: string) => { const b = objects.get(k)!.body; return typeof b === 'string' ? b.length : b.byteLength }
      return { objects: page.map((key) => ({ key, size: size(key), customMetadata: objects.get(key)!.meta })), truncated: from + 2 < keys.length, cursor: String(from + 2) }
    },
    async delete(keys) {
      for (const k of keys) objects.delete(k)
    },
  }
  return { bucket, objects }
}

const rowsOf = (objects: ReturnType<typeof memBucket>['objects'], key: string) =>
  gunzipSync(Buffer.from(objects.get(key)!.body as ArrayBuffer)).toString('utf8').split('\n').map((l) => JSON.parse(l))

describe('nightly backup', () => {
  const night1 = new Date(Date.UTC(2026, 11, 13, 7, 37))
  const night2 = new Date(Date.UTC(2026, 11, 14, 7, 37))
  const tables = () => ({
    'public.event_days': {
      cut: true,
      rows: [
        { period: '2026-12-11', row: { day: '2026-12-11', n: 4 } },
        { period: '2026-12-11', row: { day: '2026-12-11', n: 2, val: 'Q\'s "place"\nnext' } },
        { period: '2026-12-12', row: { day: '2026-12-12', n: 9 } },
      ],
    },
    'public.event_maint': { cut: false, rows: [{ period: null, row: { id: 1, last_at: '2026-12-13T07:17:00Z' } }] },
  })

  it('reads every piece the first night, and stores each under the md5 of its rows', async () => {
    const t = tables()
    const { db, calls } = fakeDb(t)
    const { bucket, objects } = memBucket()
    const r = await runBackup(db, bucket, night1)
    expect(r).toMatchObject({ night: '2026-12-13', tables: 2, pieces: 3, nightsRemoved: 0, piecesRemoved: 0 })
    expect(r.fetched).toBe(r.bytes)
    expect(calls.filter((c) => c.startsWith('backup_rows'))).toHaveLength(3)
    const m = JSON.parse(String(objects.get(nightKey('2026-12-13'))!.body)) as Manifest
    const days = m.tables.find((x) => x.table === 'public.event_days')!
    expect(days.pieces.map((p) => [p.period, p.rows])).toEqual([['2026-12-11', 2], ['2026-12-12', 1]])
    expect(rowsOf(objects, days.pieces[0].object)).toContainEqual({ day: '2026-12-11', n: 2, val: 'Q\'s "place"\nnext' })
    expect(days.pieces[0].object).toBe(pieceKey('public.event_days', '2026-12-11', days.pieces[0].md5))
    expect(m.tables.find((x) => x.table === 'public.event_maint')!.pieces[0].object).toMatch(/^pieces\/public\.event_maint\/all\.[0-9a-f]{32}\.jsonl\.gz$/)
  })

  it('reads only the pieces that changed, and lists every piece each night', async () => {
    const t = tables()
    const { db, calls } = fakeDb(t)
    const { bucket, objects } = memBucket()
    await runBackup(db, bucket, night1)
    calls.length = 0
    t['public.event_days'].rows.push({ period: '2026-12-13', row: { day: '2026-12-13', n: 1 } })
    const r = await runBackup(db, bucket, night2)
    expect(calls.filter((c) => c.startsWith('backup_rows'))).toEqual(['backup_rows public.event_days 2026-12-13'])
    expect(r.pieces).toBe(4)
    expect(r.fetched).toBeLessThan(r.bytes / 2)
    const m = JSON.parse(String(objects.get(nightKey('2026-12-14'))!.body)) as Manifest
    expect(m.tables.flatMap((x) => x.pieces).every((p) => objects.has(p.object))).toBe(true)
    // the first night still restores whole
    const m1 = JSON.parse(String(objects.get(nightKey('2026-12-13'))!.body)) as Manifest
    expect(m1.tables.flatMap((x) => x.pieces).every((p) => objects.has(p.object))).toBe(true)
  })

  it('keeps the last nights and the pieces they list, and removes the rest', async () => {
    const t = tables()
    const { db } = fakeDb(t)
    const { bucket, objects } = memBucket()
    await runBackup(db, bucket, night1, 1)
    const old = pieceKey('public.event_maint', null, (JSON.parse(String(objects.get(nightKey('2026-12-13'))!.body)) as Manifest).tables[1].pieces[0].md5)
    t['public.event_maint'].rows[0].row.last_at = '2026-12-14T07:17:00Z'
    const r = await runBackup(db, bucket, night2, 1)
    expect(r).toMatchObject({ nightsRemoved: 1, piecesRemoved: 1 })
    expect(objects.has(nightKey('2026-12-13'))).toBe(false)
    expect(objects.has(old)).toBe(false)
    expect([...objects.keys()].filter((k) => k.startsWith('pieces/'))).toHaveLength(3)
  })

  it('removes nothing, writes no night and tells the database when a night fails', async () => {
    const t = tables()
    const { db, done } = fakeDb(t)
    const { bucket, objects } = memBucket()
    await backupNight(db, bucket, night1)
    expect(done).toHaveLength(1)
    expect(done[0]).toMatchObject({ night: '2026-12-13', pieces: 3 })
    const before = [...objects.keys()]
    const failing: BackupDb = { ...db, text: async () => { throw new Error('backup_rows: HTTP 500') } }
    t['public.event_days'].rows.push({ period: '2026-12-13', row: { day: '2026-12-13', n: 1 } })
    await expect(backupNight(failing, bucket, night2)).rejects.toThrow('HTTP 500')
    expect(done[1]).toEqual({ error: 'backup_rows: HTTP 500' })
    expect([...objects.keys()]).toEqual(before)
  })

  it('refuses answers that are not what the database sends', async () => {
    const { bucket } = memBucket()
    const bad = (v: unknown): BackupDb => ({ json: async (fn) => (fn === 'backup_tables' ? [{ table: 'public.x', cols: [], cutBy: 'day' }] : v), text: async () => 'nope' })
    await expect(runBackup(bad([['2026-1-1', 1, 'a'.repeat(32)]]), bucket)).rejects.toThrow('bad piece')
    await expect(runBackup(bad([['2026-01-01', 1, 'a'.repeat(32)]]), bucket)).rejects.toThrow('no md5')
    await expect(runBackup({ json: async () => [{ table: 'public.x; drop', cols: [] }], text: async () => '' }, bucket)).rejects.toThrow('bad table')
  })
})

describe('supabaseDb', () => {
  it('sends the key with every call, and reads text either way PostgREST gives it', async () => {
    const seen: { url: string; body: unknown; accept: string | null }[] = []
    const answers = [
      new Response('[1]', { headers: { 'content-type': 'application/json' } }),
      new Response('abc\n{"a":1}', { headers: { 'content-type': 'text/plain; charset=utf-8' } }),
      new Response('"abc\\n{\\"a\\":1}"', { headers: { 'content-type': 'application/json' } }),
      new Response(null, { status: 204 }),
      new Response('{"message":"not allowed"}', { status: 401 }),
    ]
    const f = (async (url: string, init: RequestInit) => {
      seen.push({ url, body: JSON.parse(String(init.body)), accept: new Headers(init.headers).get('accept') })
      return answers.shift()!
    }) as unknown as typeof fetch
    const db = supabaseDb('https://x.supabase.co', 'pub', 'k'.repeat(40), f)
    expect(await db.json('backup_tables', {})).toEqual([1])
    expect(await db.text('backup_rows', { p_table: 't' })).toBe('abc\n{"a":1}')
    expect(await db.text('backup_rows', { p_table: 't' })).toBe('abc\n{"a":1}')
    expect(await db.json('backup_done', { p_report: {} })).toBeNull()
    await expect(db.json('backup_tables', {})).rejects.toThrow('HTTP 401')
    expect(seen[0]).toEqual({ url: 'https://x.supabase.co/rest/v1/rpc/backup_tables', body: { p_key: 'k'.repeat(40) }, accept: 'application/json' })
    // Production refuses text/plain for a text function (406 PGRST107), so the text is asked for as JSON.
    expect(seen.slice(1, 3).map((c) => c.accept)).toEqual(['application/json', 'application/json'])
  })

  it('gzips', async () => {
    expect(gunzipSync(Buffer.from(await gzip('héllo\nworld'))).toString('utf8')).toBe('héllo\nworld')
  })
})

describe('schedule', () => {
  it('runs on a cron wrangler.jsonc sets, clear of the database jobs', () => {
    const cfg = readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8')
    expect(cfg).toContain(`"${BACKUP_CRON}"`)
    expect(cfg).toContain('"binding": "BACKUPS"')
    expect(Number(BACKUP_CRON.split(' ')[0])).not.toBeOneOf([0, 17, 47])
  })
})
