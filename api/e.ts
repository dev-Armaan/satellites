/**
 * POST /api/e  — the in-app events relay (src/lib/telemetry.ts → here → the `log_events` RPC).
 *
 * Why a relay: the browser sends events with `navigator.sendBeacon` when the tab is hidden, which can only make
 * a same-origin "simple" request (no custom headers, so it cannot carry the Supabase apikey or pass a CORS
 * preflight). This function adds the key server-side (the publishable one: it can only call anon RPCs) and the
 * visitor's country from the edge: Cloudflare's `cf-ipcountry` header.
 *
 * Privacy: the IP address is never read, logged or forwarded; only the two-letter country the edge derives from it.
 * The body is parsed and re-serialised (sid, ctx, events), never forwarded as raw bytes; the database validates
 * every field again against its allow-list.
 *
 * Where it goes: to the event buffer when the Worker gives one (worker/eventBuffer.ts: it sends every 10 seconds, in
 * one call, what the tabs sent meanwhile), else straight to `log_events`, as also when the buffer cannot be reached.
 *
 * Always answers 204 (fire-and-forget; the browser never retries), except 405 for non-POST and 413 for > 16 KB.
 */
import { isProductionHost, supabaseConfig } from './_lib/env.js'

const MAX_BYTES = 16_384

/** Where batches wait for the database (worker/eventBuffer.ts). Throws when it cannot be reached. */
export interface EventSink {
  add(sid: string, batch: string, events: number, view: boolean): Promise<boolean>
}

interface Batch {
  sid: string
  ctx: Record<string, unknown>
  events: unknown[]
}

/** The batch as the database takes it, or null for junk. */
export function relayBatch(raw: string, country: string | null): Batch | null {
  let v: unknown
  try {
    v = JSON.parse(raw)
  } catch {
    return null
  }
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null
  const { sid, ctx, events } = v as Record<string, unknown>
  if (typeof sid !== 'string' || !/^[A-Za-z0-9_-]{16,32}$/.test(sid) || !Array.isArray(events) || !events.length || events.length > 50) return null
  const c: Record<string, unknown> = ctx && typeof ctx === 'object' && !Array.isArray(ctx) ? { ...(ctx as Record<string, unknown>) } : {}
  delete c.country // only the edge's word for it
  const cc = country?.trim().toLowerCase()
  if (cc && /^[a-z]{2}$/.test(cc) && cc !== 'xx') c.country = cc
  return { sid, ctx: c, events }
}

/** The body of a `log_events` call. */
export function relayBody(raw: string, country: string | null): string | null {
  const batch = relayBatch(raw, country)
  return batch && JSON.stringify({ batch })
}

export async function handleEvents(request: Request, buffer?: EventSink | null): Promise<Response> {
  if (request.method !== 'POST') return new Response(null, { status: 405, headers: { allow: 'POST' } })
  const done = (status = 204) => new Response(null, { status, headers: { 'cache-control': 'no-store' } })
  // Preview versions and the staging copy share the production database: only production writes (the client also
  // sends nothing off the production hosts). One Worker serves every hostname, so it is the request's host that
  // says (PRODUCTION_HOSTS). With that unset (local checks) the relay works as configured.
  if (!isProductionHost(new URL(request.url).hostname)) return done()
  const len = Number(request.headers.get('content-length') ?? 0)
  if (len > MAX_BYTES) return done(413)
  const raw = await request.text().catch(() => '')
  if (!raw || raw.length > MAX_BYTES) return done(raw ? 413 : 204)
  const batch = relayBatch(raw, request.headers.get('cf-ipcountry'))
  if (!batch) return done()
  if (buffer) {
    try {
      const view = batch.events.some((e) => (e as { type?: unknown } | null)?.type === 'view')
      await buffer.add(batch.sid, JSON.stringify(batch), batch.events.length, view)
      return done()
    } catch {
      /* unreachable: straight to the database, as before the buffer */
    }
  }
  const cfg = supabaseConfig()
  if (!cfg) return done()
  try {
    await fetch(`${cfg.url}/rest/v1/rpc/log_events`, {
      method: 'POST',
      headers: { apikey: cfg.key, authorization: `Bearer ${cfg.key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ batch }),
      signal: AbortSignal.timeout(4000),
    })
  } catch {
    /* fire-and-forget */
  }
  return done()
}
