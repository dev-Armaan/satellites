/**
 * The event buffer: one Durable Object that holds the tabs' event batches and sends them to the database every 10
 * seconds (the queue and why: worker/eventQueue.ts; the database's side: supabase/migrations/0040).
 *
 * Why one, and where: one queue is what makes the database's load one call every 10 seconds whatever the traffic,
 * and lets a visit in or turns it away whole. It is placed in eastern North America ('enam'), beside the database
 * (us-east-1): its calls are the slow part, a visitor's handoff is not waited on by the page (sendBeacon). A Durable
 * Object takes about 1,000 requests a second; the busiest minute so far was about 40.
 *
 * The Worker (api/e.ts) hands it each batch, and sends the batch straight to log_events as before when it cannot be
 * reached, when the Worker has no key to the database (WORKER_DB_KEY), or when the dashboard variable EVENTS_DIRECT is
 * '1' (the switch that turns the buffer off without a deploy: a rollback cannot cross the deploy that created it).
 */
import { DurableObject, type DurableObjectState } from 'cloudflare:workers'
import { supabaseConfig } from '../api/_lib/env.js'
import type { EventSink } from '../api/e.ts'
import { EventQueue, eventDb } from './eventQueue.ts'

export interface EventBufferEnv {
  WORKER_DB_KEY?: string
}

export class EventBuffer extends DurableObject<EventBufferEnv> {
  private readonly queue: EventQueue

  constructor(ctx: DurableObjectState, env: EventBufferEnv) {
    super(ctx, env)
    const { storage } = ctx
    const cfg = supabaseConfig()
    const db = cfg && env.WORKER_DB_KEY ? eventDb(cfg.url, cfg.key, env.WORKER_DB_KEY) : null
    const none = async () => ({ status: 0, body: 'not configured' })
    this.queue = new EventQueue({
      sql: storage.sql,
      now: () => Date.now(),
      getAlarm: () => storage.getAlarm(),
      setAlarm: (at) => storage.setAlarm(at),
      many: db ? db.many : none,
      one: db ? db.one : none,
    })
  }

  /** A tab's batch (api/e.ts). False: turned away, and counted. */
  add(sid: string, batch: string, events: number, view: boolean): Promise<boolean> {
    return this.queue.add(sid, batch, events, view)
  }

  async alarm(): Promise<void> {
    await this.queue.flush()
  }
}

/** The binding (wrangler.jsonc durable_objects), as far as the Worker uses it. */
export interface EventBufferNamespace {
  idFromName(name: string): unknown
  get(id: unknown, options?: { locationHint?: string }): { add(sid: string, batch: string, events: number, view: boolean): Promise<boolean> }
}

/** The buffer for api/e.ts, or null where it is not to be used (see the top of this file). */
export function eventSink(env: { EVENTS?: EventBufferNamespace; WORKER_DB_KEY?: string; EVENTS_DIRECT?: string }): EventSink | null {
  const ns = env.EVENTS
  if (!ns || !env.WORKER_DB_KEY || env.EVENTS_DIRECT === '1') return null
  return { add: (sid, batch, events, view) => ns.get(ns.idFromName('events'), { locationHint: 'enam' }).add(sid, batch, events, view) }
}
