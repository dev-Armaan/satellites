/**
 * The event buffer's queue (worker/eventBuffer.ts holds it in a Durable Object; supabase/migrations/0040 is the
 * database's side). Owner, 2026-12-06: step 5 of keeping the project on Supabase's Free plan.
 *
 * Why one queue in front of the database: each batch a tab sent was a request to the database of its own, 30,000 to
 * 60,000 a day now and 2,500 a minute at a viral peak. Here the batches wait, in order, and every 10 seconds what
 * is waiting goes in one call (log_events_many, up to MAX_ENTRIES batches): about 9,000 calls a day whatever the
 * traffic. While the database is slow or down they keep waiting, an hour at most, and are sent at a pace its
 * overall limit (6,000 events a minute) takes.
 *
 * What it keeps whole: a visit. A tab the queue has not seen is let in only while the last minute brought fewer than
 * ADMIT_PER_MIN events, and once let in, all its batches are kept; a tab turned away stays turned away. So on a day
 * busier than the database takes, some visits are missing entirely and the rest are complete, rather than every visit
 * missing a random part. What is turned away, or dropped after waiting an hour, is counted (a visit when the batch
 * was a tab's first), and the counts go to the database as entries of their own, for the admin page's health line.
 *
 * Nothing is stored twice: every entry has the queue's number, the database keeps the highest it has stored for this
 * queue, and a call repeated because its answer was lost stores nothing again (the queue names itself with a random
 * id it keeps, so a queue whose storage was lost starts afresh).
 *
 * When the database refuses the queue itself (log_events_many not there yet, or the Worker's key not set there:
 * 401, 403, 404), the batches go one by one to log_events, as before the buffer, rather than wait to be dropped.
 */

export type SqlValue = string | number | null

/** The part of a Durable Object's SQLite storage (ctx.storage.sql) the queue uses. */
export interface Sql {
  exec(query: string, ...bindings: SqlValue[]): { toArray(): Record<string, SqlValue>[] }
}

/** An answer from the database's API: its HTTP status (0 for none: a network failure or a timeout) and body. */
export interface Answer {
  status: number
  body: string
}

export interface QueueDeps {
  sql: Sql
  now(): number
  /** The Durable Object's one alarm: when it is due (null: none), and setting it. */
  getAlarm(): Promise<number | null>
  setAlarm(at: number): Promise<void>
  /** log_events_many, its p_flush as JSON text */
  many(flush: string): Promise<Answer>
  /** log_events, its batch as JSON text */
  one(batch: string): Promise<Answer>
}

/** A batch waits this long for the next call (the first batch of a quiet spell starts the wait). */
export const FLUSH_MS = 10_000
/** Between calls while more is waiting. */
const DRAIN_MS = 1_000
/** The longest wait after calls that failed: 10 s, doubling. */
const MAX_BACKOFF_MS = 5 * 60_000
/** A batch waits at most this long; then it is dropped and counted as missed. */
export const KEEP_MS = 60 * 60_000
/** Entries a call: 250 new tabs take ~0.3 s on the local copy of the database, inside anon's 3 s statement timeout. */
export const MAX_ENTRIES = 250
const MAX_BYTES = 1_000_000
/** A new tab is let in while the last minute brought fewer events than this (the database's overall limit is 6,000). */
export const ADMIT_PER_MIN = 4_000
/** Events sent a minute at most: a backlog is sent at this pace, under the database's limit. */
export const SEND_PER_MIN = 5_000
/** A tab's events, all told: the database keeps no more (0020). */
const TAB_EVENTS = 2_000
/** Batches waiting at most (some hours of a viral day). */
const MAX_ROWS = 200_000
/** A tab not heard from in this long is forgotten (memory only). */
const TAB_MEMORY_MS = 2 * 3600_000

/** Events in a sliding minute, as the database counts them (event_rate): this minute, and the last in proportion. */
class Minute {
  private start = 0
  private cur = 0
  private prev = 0
  private roll(now: number) {
    const m = Math.floor(now / 60_000) * 60_000
    if (m === this.start) return
    this.prev = m - this.start === 60_000 ? this.cur : 0
    this.cur = 0
    this.start = m
  }
  add(now: number, n: number) {
    this.roll(now)
    this.cur += n
  }
  rate(now: number): number {
    this.roll(now)
    return this.cur + this.prev * (1 - (now - this.start) / 60_000)
  }
}

interface Row {
  id: number
  at: number
  sid: string
  n: number
  v: number
  body: string
}

export class EventQueue {
  readonly id: string
  private rows: number
  private readonly tabs = new Map<string, { n: number; at: number }>()
  private readonly refused = new Map<string, number>()
  private readonly incoming = new Minute()
  private readonly sent = new Minute()
  private size = MAX_ENTRIES
  private failures = 0
  /** The alarm as last set or read; undefined: not read yet. */
  private alarmAt: number | null | undefined
  private flushing = false
  private prunedAt = 0

  constructor(private readonly d: QueueDeps) {
    const { sql } = d
    sql.exec(`create table if not exists q (id integer primary key autoincrement, at integer not null,
      sid text not null, n integer not null, v integer not null, body text not null)`)
    sql.exec('create table if not exists missed (id integer primary key check (id = 1), visits integer not null, events integer not null)')
    sql.exec('insert or ignore into missed (id, visits, events) values (1, 0, 0)')
    sql.exec('create table if not exists meta (k text primary key, v text not null)')
    const id = sql.exec("select v from meta where k = 'id'").toArray()[0]?.v
    this.id = typeof id === 'string' ? id : crypto.randomUUID()
    if (id == null) sql.exec("insert into meta (k, v) values ('id', ?)", this.id)
    this.rows = Number(sql.exec('select count(*) as c from q').toArray()[0].c)
  }

  /** Batches waiting (for tests and the health of the queue). */
  get waiting(): number {
    return this.rows
  }

  /**
   * A tab's batch, as log_events takes it (JSON text), with its sid, its number of events and whether it is the tab's
   * first (it has a view). False: turned away (counted) or over the tab's allowance (not counted: the database would
   * drop it too).
   */
  async add(sid: string, body: string, n: number, view: boolean): Promise<boolean> {
    const now = this.d.now()
    this.prune(now)
    if (this.refused.has(sid)) {
      this.refused.set(sid, now)
      this.miss(0, n)
      return false
    }
    let tab = this.tabs.get(sid)
    if (!tab && (this.incoming.rate(now) >= ADMIT_PER_MIN || this.rows >= MAX_ROWS)) {
      this.refused.set(sid, now)
      this.miss(view ? 1 : 0, n)
      return false
    }
    if (this.rows >= MAX_ROWS) {
      this.miss(0, n)
      return false
    }
    if (!tab) this.tabs.set(sid, (tab = { n: 0, at: now }))
    if (tab.n + n > TAB_EVENTS) return false
    this.incoming.add(now, n + (tab.n === 0 ? 1 : 0)) // a new tab counts one more, as in the database
    tab.n += n
    tab.at = now
    this.d.sql.exec('insert into q (at, sid, n, v, body) values (?, ?, ?, ?, ?)', now, sid, n, view ? 1 : 0, body)
    this.rows++
    if (this.alarmAt === undefined) this.alarmAt = await this.d.getAlarm()
    if (this.alarmAt == null) await this.alarm(now + FLUSH_MS)
    return true
  }

  /** The alarm: send what is waiting, and set the next one if more is. */
  async flush(): Promise<void> {
    this.alarmAt = null
    if (this.flushing) return
    this.flushing = true
    try {
      const next = await this.flushOnce()
      // A batch added meanwhile set an alarm FLUSH_MS on; this one says when to try again, sooner or later.
      if (next != null) await this.alarm(next)
    } finally {
      this.flushing = false
    }
  }

  private async alarm(at: number) {
    this.alarmAt = at
    await this.d.setAlarm(at)
  }

  private miss(visits: number, events: number) {
    if (visits || events) this.d.sql.exec('update missed set visits = visits + ?, events = events + ?', visits, events)
  }

  private prune(now: number) {
    if (now - this.prunedAt < 60_000) return
    this.prunedAt = now
    for (const [sid, t] of this.tabs) if (now - t.at > TAB_MEMORY_MS) this.tabs.delete(sid)
    for (const [sid, at] of this.refused) if (now - at > TAB_MEMORY_MS) this.refused.delete(sid)
  }

  /** One call. Returns when to call again, or null when nothing waits. */
  private async flushOnce(): Promise<number | null> {
    const { sql } = this.d
    const now = this.d.now()
    // Waited too long: dropped, and counted. The counts wait in the queue as an entry of their own, never dropped.
    const stale = sql.exec("select count(*) as c, coalesce(sum(v), 0) as v, coalesce(sum(n), 0) as n from q where at < ? and sid <> ''", now - KEEP_MS).toArray()[0]
    if (Number(stale.c)) {
      sql.exec("delete from q where at < ? and sid <> ''", now - KEEP_MS)
      this.rows -= Number(stale.c)
      this.miss(Number(stale.v), Number(stale.n))
    }
    const m = sql.exec('select visits, events from missed').toArray()[0]
    if (Number(m.visits) || Number(m.events)) {
      sql.exec("insert into q (at, sid, n, v, body) values (?, '', 0, 0, ?)", now, JSON.stringify({ missed: { visits: m.visits, events: m.events } }))
      sql.exec('update missed set visits = 0, events = 0')
      this.rows++
    }

    const head = sql.exec('select id, at, sid, n, v, body from q order by id limit ?', this.size).toArray() as unknown as Row[]
    if (!head.length) return null
    // As much as one call takes, and the minute's pace allows (a backlog goes at SEND_PER_MIN).
    const budget = SEND_PER_MIN - this.sent.rate(now)
    const take: Row[] = []
    let bytes = 0
    let events = 0
    for (const r of head) {
      if (take.length && bytes + r.body.length > MAX_BYTES) break
      if (events + r.n > budget) break
      take.push(r)
      bytes += r.body.length
      events += r.n
    }
    if (!take.length) return now + 5_000 // the minute's pace is spent

    const entries = take.map((r) => `[${r.id},${Math.max(0, now - r.at)},${r.body}]`).join(',')
    const a = await this.d.many(`{"buffer":${JSON.stringify(this.id)},"entries":[${entries}]}`)
    const after = this.d.now()
    if (a.status >= 200 && a.status < 300) {
      // Stored, or stored by an earlier call whose answer was lost: done with, either way.
      this.drop(take)
      this.sent.add(after, events)
      this.failures = 0
      this.size = Math.min(MAX_ENTRIES, this.size * 2)
      return this.rows ? after + DRAIN_MS : null
    }
    if (a.status === 400) {
      // Something in the call the database cannot take. Halve until it is one entry, then drop that one: it would
      // otherwise hold up everything behind it.
      if (take.length === 1) {
        this.drop(take)
        this.miss(take[0].v, take[0].n)
        return this.rows ? after + DRAIN_MS : null
      }
      this.size = Math.max(1, Math.floor(take.length / 2))
      return after + DRAIN_MS
    }
    if (a.status === 401 || a.status === 403 || a.status === 404) {
      // Refused before anything was stored. The counts of missed go back to be counted on, as one entry next time
      // (log_events cannot take them, and one entry a call would pile up at the head of the queue).
      const counts = take.filter((r) => !r.sid)
      for (const r of counts) {
        const { missed } = JSON.parse(r.body) as { missed: { visits: number; events: number } }
        this.miss(missed.visits, missed.events)
      }
      this.drop(counts)
      await this.direct(take)
      return this.rows ? this.d.now() + FLUSH_MS : null
    }
    // No answer, or the database's own trouble (a timeout is a 500): fewer at a time, after a wait that doubles.
    this.failures++
    this.size = Math.max(1, Math.floor(take.length / 2))
    return after + Math.min(MAX_BACKOFF_MS, FLUSH_MS * 2 ** (this.failures - 1))
  }

  private drop(rows: Row[]) {
    if (!rows.length) return
    this.d.sql.exec(`delete from q where id in (${rows.map((r) => r.id).join(',')})`)
    this.rows -= rows.length
  }

  /** Each batch to log_events, six at a time, as the Worker sent them before the buffer. The counts of missed stay. */
  private async direct(rows: Row[]) {
    const batches = rows.filter((r) => r.sid)
    const done: Row[] = []
    for (let i = 0; i < batches.length; i += 6) {
      const answers = await Promise.all(batches.slice(i, i + 6).map((r) => this.d.one(`{"batch":${r.body}}`)))
      answers.forEach((a, j) => {
        // Stored, or refused as no batch (400): either way not tried again. Anything else waits for the next call.
        if ((a.status >= 200 && a.status < 300) || a.status === 400) done.push(batches[i + j])
      })
    }
    this.drop(done)
  }
}

/** The database's two functions, through its API: the publishable key, and the Worker's key for the buffer's. */
export function eventDb(url: string, apikey: string, workerKey: string, fetchFn: typeof fetch = fetch) {
  const call = async (fn: string, body: string): Promise<Answer> => {
    try {
      const res = await fetchFn(`${url}/rest/v1/rpc/${fn}`, {
        method: 'POST',
        headers: { apikey, authorization: `Bearer ${apikey}`, 'content-type': 'application/json' },
        body,
        signal: AbortSignal.timeout(15_000),
      })
      return { status: res.status, body: (await res.text()).slice(0, 500) }
    } catch (e) {
      return { status: 0, body: String(e) }
    }
  }
  return {
    many: (flush: string) => call('log_events_many', `{"p_key":${JSON.stringify(workerKey)},"p_flush":${flush}}`),
    one: (batch: string) => call('log_events', batch),
  }
}
