/** The event buffer's queue (worker/eventQueue.ts), over real SQLite (node:sqlite, as a Durable Object's storage is).
 *  npx vitest run --config scripts/backend-vitest.config.ts worker/eventQueue.test.ts */
import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it, vi } from 'vitest'
import { ADMIT_PER_MIN, EventQueue, FLUSH_MS, KEEP_MS, MAX_ENTRIES, SEND_PER_MIN, eventDb, type Answer, type Sql, type SqlValue } from './eventQueue.ts'

function sqlite(db = new DatabaseSync(':memory:')): Sql {
  return {
    exec(query, ...bindings) {
      const st = db.prepare(query)
      const rows = /^\s*select|returning/i.test(query) ? st.all(...bindings) : (st.run(...bindings), [])
      return { toArray: () => rows.map((r) => ({ ...r })) as Record<string, SqlValue>[] }
    },
  }
}

/** A database that answers as 0040's log_events_many does: it skips ids it has stored for the buffer. */
function fakeDb() {
  const last = new Map<string, number>()
  const stored: { sid: string; age: number; events: number }[] = []
  const missed = { visits: 0, events: 0 }
  const direct: string[] = []
  let answer: (flush: { entries: unknown[] }) => Answer | 'store-then-lose' = () => ({ status: 200, body: '{}' })
  const calls: { buffer: string; entries: [number, number, Record<string, unknown>][] }[] = []
  const many = vi.fn(async (text: string): Promise<Answer> => {
    const flush = JSON.parse(text)
    calls.push(flush)
    const a = answer(flush)
    if (a !== 'store-then-lose' && a.status !== 200) return a
    let mark = last.get(flush.buffer) ?? 0
    for (const [id, age, e] of flush.entries) {
      if (id <= mark) continue
      mark = id
      if (e.missed) {
        missed.visits += e.missed.visits
        missed.events += e.missed.events
      } else stored.push({ sid: e.sid, age, events: e.events.length })
    }
    last.set(flush.buffer, mark)
    return a === 'store-then-lose' ? { status: 0, body: 'timeout' } : a
  })
  const one = vi.fn(async (text: string): Promise<Answer> => {
    direct.push(JSON.parse(text).batch.sid)
    return { status: 204, body: '' }
  })
  return { many, one, stored, missed, direct, calls, answer: (f: typeof answer) => (answer = f) }
}

function setup(sql = sqlite(), t0 = Date.UTC(2026, 11, 12, 12, 0, 30)) {
  const clock = { t: t0 }
  const alarm = { at: null as number | null, sets: 0 }
  const db = fakeDb()
  const deps = {
    sql,
    now: () => clock.t,
    getAlarm: async () => alarm.at,
    setAlarm: async (at: number) => {
      alarm.at = at
      alarm.sets++
    },
    many: db.many,
    one: db.one,
  }
  const q = new EventQueue(deps)
  /** Run the alarm when it is due, as the Durable Object does. */
  const fire = async () => {
    if (alarm.at == null) throw new Error('no alarm')
    clock.t = Math.max(clock.t, alarm.at)
    alarm.at = null
    await q.flush()
  }
  return { q, db, clock, alarm, fire, deps }
}

const batch = (sid: string, n = 1, view = false) =>
  JSON.stringify({ sid, ctx: { device: 'phone' }, events: Array.from({ length: n }, (_, i) => ({ type: view && i === 0 ? 'view' : 'search', p: {} })) })
const add = (q: EventQueue, sid: string, n = 1, view = false) => q.add(sid, batch(sid, n, view), n, view)

describe('EventQueue', () => {
  it('holds batches and sends them in one call FLUSH_MS after the first, in order, with their ages', async () => {
    const { q, db, clock, alarm, fire } = setup()
    await add(q, 'tab-aaaaaaaaaaaaaaaa', 2, true)
    clock.t += 3000
    await add(q, 'tab-bbbbbbbbbbbbbbbb', 1, true)
    await add(q, 'tab-aaaaaaaaaaaaaaaa', 1)
    expect(alarm.sets).toBe(1)
    expect(alarm.at).toBe(clock.t - 3000 + FLUSH_MS)
    expect(db.many).not.toHaveBeenCalled()
    await fire()
    expect(db.many).toHaveBeenCalledTimes(1)
    expect(db.calls[0].buffer).toMatch(/^[0-9a-f-]{36}$/)
    expect(db.calls[0].entries.map(([id, age, e]) => [id, age, e.sid])).toEqual([
      [1, 10_000, 'tab-aaaaaaaaaaaaaaaa'],
      [2, 7_000, 'tab-bbbbbbbbbbbbbbbb'],
      [3, 7_000, 'tab-aaaaaaaaaaaaaaaa'],
    ])
    expect(db.calls[0].entries[0][2]).toEqual(JSON.parse(batch('tab-aaaaaaaaaaaaaaaa', 2, true)))
    expect(q.waiting).toBe(0)
    expect(alarm.at).toBeNull() // nothing waits: no alarm until the next batch
    await add(q, 'tab-aaaaaaaaaaaaaaaa')
    expect(alarm.at).toBe(clock.t + FLUSH_MS)
  })

  it('sends at most MAX_ENTRIES a call, then the rest a second later', async () => {
    const { q, db, clock, alarm, fire } = setup()
    for (let i = 0; i < MAX_ENTRIES + 10; i++) await add(q, `tab-${String(i).padStart(16, '0')}`, 1, true)
    await fire()
    expect(db.calls[0].entries).toHaveLength(MAX_ENTRIES)
    expect(alarm.at).toBe(clock.t + 1000)
    await fire()
    expect(db.calls[1].entries).toHaveLength(10)
    expect(db.stored).toHaveLength(MAX_ENTRIES + 10)
  })

  it('keeps batches through failures, fewer a call and waiting longer each time, and stores each once', async () => {
    const { q, db, clock, alarm, fire } = setup()
    for (let i = 0; i < 8; i++) await add(q, `tab-${String(i).padStart(16, '0')}`, 1, true)
    db.answer(() => ({ status: 503, body: '' }))
    const t = clock.t
    await fire()
    expect(alarm.at).toBe(t + FLUSH_MS + 10_000)
    await fire()
    expect(alarm.at).toBe(t + FLUSH_MS + 10_000 + 20_000)
    expect(db.calls.map((c) => c.entries.length)).toEqual([8, 4])
    // The database stored the next call but its answer was lost: the call after repeats it, and nothing is stored twice.
    db.answer(() => 'store-then-lose')
    await fire()
    db.answer(() => ({ status: 200, body: '{}' }))
    while (q.waiting) await fire()
    expect(db.stored.map((s) => s.sid)).toEqual(Array.from({ length: 8 }, (_, i) => `tab-${String(i).padStart(16, '0')}`))
    expect(q.waiting).toBe(0)
  })

  it('drops an entry the database cannot take, alone, and counts it', async () => {
    const { q, db, fire } = setup()
    for (let i = 0; i < 4; i++) await add(q, `tab-${String(i).padStart(16, '0')}`, 2, true)
    db.answer((f) => (f.entries.some((e) => (e as [number, number, { sid: string }])[2].sid === 'tab-0000000000000002') ? { status: 400, body: '22023' } : { status: 200, body: '{}' }))
    for (let i = 0; i < 6 && q.waiting; i++) await fire()
    expect(db.stored.map((s) => s.sid)).toEqual(['tab-0000000000000000', 'tab-0000000000000001', 'tab-0000000000000003'])
    await add(q, 'tab-0000000000000009')
    await fire()
    expect(db.missed).toEqual({ visits: 1, events: 2 })
  })

  it('lets a new tab in only under ADMIT_PER_MIN, keeps the tabs it let in, and counts what it turned away', async () => {
    const { q, db, clock, fire } = setup()
    expect(await add(q, 'tab-known000000000', 1, true)).toBe(true)
    for (let i = 0; i < ADMIT_PER_MIN / 50; i++) await add(q, `tab-${String(i).padStart(16, '0')}`, 49, true)
    expect(await add(q, 'tab-late0000000000', 3, true)).toBe(false) // a new visit: turned away
    expect(await add(q, 'tab-known000000000', 2)).toBe(true) // one let in before: kept
    clock.t += 90_000 // a quiet minute and a half later
    expect(await add(q, 'tab-late0000000000', 2)).toBe(false) // still turned away: never half a visit
    expect(await add(q, 'tab-new00000000000', 1, true)).toBe(true)
    while (q.waiting) await fire()
    expect(db.missed).toEqual({ visits: 1, events: 5 })
    expect(db.stored.filter((s) => s.sid === 'tab-known000000000').map((s) => s.events)).toEqual([1, 2])
  })

  it('drops what waited past KEEP_MS, counted, and sends a backlog at SEND_PER_MIN', async () => {
    const { q, db, clock, alarm, fire } = setup()
    db.answer(() => ({ status: 0, body: 'down' }))
    const t0 = clock.t
    for (let i = 0; i < 100; i++) await add(q, `tab-${String(i).padStart(16, '0')}`, 1, true)
    // Half an hour later the database is still down, and 300 batches of 40 events come, 10 a minute.
    clock.t += KEEP_MS / 2
    for (let i = 0; i < 300; i++) {
      await add(q, `tab-b${String(i).padStart(15, '0')}`, 40, true)
      clock.t += 6_000
    }
    clock.t = t0 + KEEP_MS + 1
    alarm.at = clock.t
    db.answer(() => ({ status: 200, body: '{}' }))
    // 300 batches of 40 events wait: 125 a minute go (SEND_PER_MIN / 40), in calls a second apart.
    const t = clock.t
    while (q.waiting) await fire()
    expect(db.stored).toHaveLength(300)
    expect(db.missed).toEqual({ visits: 100, events: 100 })
    expect(clock.t - t).toBeGreaterThan(60_000 * (300 * 40 / SEND_PER_MIN - 1.5))
    expect(clock.t - t).toBeLessThan(60_000 * (300 * 40 / SEND_PER_MIN))
  })

  it('sends each batch to log_events when the database does not know the buffer, and keeps the counts', async () => {
    const { q, db, fire, clock } = setup()
    for (let i = 0; i < ADMIT_PER_MIN / 50; i++) await add(q, `tab-${String(i).padStart(16, '0')}`, 49, true)
    await add(q, 'tab-late0000000000', 3, true)
    db.answer(() => ({ status: 404, body: 'PGRST202' }))
    await fire()
    expect(db.direct).toHaveLength(ADMIT_PER_MIN / 50)
    expect(q.waiting).toBe(0)
    clock.t += 60_000
    await add(q, 'tab-x000000000000000')
    db.answer(() => ({ status: 200, body: '{}' }))
    await fire()
    expect(db.missed).toEqual({ visits: 1, events: 3 })
    expect(db.calls.at(-1)!.entries.filter((e) => 'missed' in e[2])).toHaveLength(1)
  })

  it('keeps its name and its batches across a restart', async () => {
    const sql = sqlite()
    const a = setup(sql)
    await add(a.q, 'tab-aaaaaaaaaaaaaaaa', 1, true)
    const b = setup(sql)
    expect(b.q.id).toBe(a.q.id)
    expect(b.q.waiting).toBe(1)
  })
})

describe('eventDb', () => {
  it('posts the flush as it is, with the Worker\'s key, and answers status 0 for no answer', async () => {
    const fetchFn = vi.fn(async () => new Response('{"stored":1}', { status: 200 }))
    const db = eventDb('https://x.supabase.co', 'pk', 'worker-key', fetchFn as unknown as typeof fetch)
    expect(await db.many('{"buffer":"b","entries":[]}')).toEqual({ status: 200, body: '{"stored":1}' })
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://x.supabase.co/rest/v1/rpc/log_events_many')
    expect(JSON.parse(init.body as string)).toEqual({ p_key: 'worker-key', p_flush: { buffer: 'b', entries: [] } })
    await db.one('{"batch":{}}')
    expect((fetchFn.mock.calls[1] as unknown as [string])[0]).toBe('https://x.supabase.co/rest/v1/rpc/log_events')
    const down = eventDb('https://x.supabase.co', 'pk', 'k', (async () => { throw new Error('reset') }) as unknown as typeof fetch)
    expect((await down.many('{}')).status).toBe(0)
  })
})
