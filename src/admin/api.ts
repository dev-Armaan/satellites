/**
 * The admin page's data: Supabase Auth (email magic link), the `admin_stats` RPC (stats computed hourly and stored)
 * and `admin_live` (what was counted since: sessions, searches and shares only, cheap enough to ask for at any time).
 * supabase-js lives only in this chunk (the app talks to PostgREST with fetch, src/lib/backend.ts).
 *
 * The health line reads `admin_health` (0038): the database's size and the raw tables' state, as maintenance last left
 * them, the nightly backup's last result (0039), and how events reach the database (0040: through the buffer, and what
 * was turned away).
 *
 * The page is not the security boundary: admin_stats checks the signed-in email against a private
 * admins table inside the database and refuses everyone else (anon has no grant at all).
 */
import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js'

export type Range = '24h' | '7d' | '30d' | 'all'
export const RANGES: Range[] = ['24h', '7d', '30d', 'all']

export type Ranked = [string, number][]

export interface AdminStats {
  range: Range
  generatedAt: number
  /** Where the range starts, ms: the hour 24 hours before this one for 24h (0019; now - 24 h before); Eastern midnight
   *  6 or 29 days before today for 7d and 30d; the first day for all. Null from a database before 0016, whose 7d and 30d
   *  ran back from now and whose days were UTC. */
  from: number | null
  bucket: 'hour' | 'day'
  /** Event counts by type, plus `session` (tabs). `search` and `session` include hours rebuilt after an outage (0015) */
  totals: Record<string, number>
  /** `search` and `session` as the database recorded them, without the rebuilt hours: the denominators for ratios and
   *  shares, whose numerators (results, devices, places…) only exist for recorded events. Equal to totals before 0015. */
  recorded: { search: number; session: number }
  /** Sum over every value of each top-list dimension ('search.label' → searches with a label), for percentages */
  dimTotals: Record<string, number>
  /** Distinct tabs (per day, summed) that reached each stage */
  funnel: Record<string, number>
  /** [bucket start ms, searches, shares, sessions, time-lapse opens (0 from a database before 0024)] */
  series: [number, number, number, number, number][]
  /** 'search.label', 'search.country', 'search.source', 'search.cell', 'session.device', 'session.country',
   *  'session.ref', 'session.utm', 'pass_open.sat', 'pass_open.verdict', 'share_action.sat', 'share_action.action',
   *  'timelapse_open.from', 'timelapse_share.action' (0024), 'support_click.from' (0029), 'session.lang' (0027: tabs that named a language, all 20
   *  from 0028, and the ones the app used to speak from 0032), 'session.browser_lang' and 'session.browser_lang_searched' (0028: tabs by the browser's first
   *  language, any language, and those of them that searched; every value) */
  top: Record<string, Ranked>
  /** `legs` (0031): where a search's wait went, per leg (src/app/telemetry.ts searchLegs): how many searches said it,
   *  its median and its 90th percentile in ms. Empty from a database before 0031, and until a search has said one. */
  results: { n: number; p50Ms: number | null; p90Ms: number | null; partial: number; archiveFailed: number; legs: Record<string, Leg> }
  vitals: { n: number; lcp: number | null; inp: number | null; cls: number | null }
  recentSearches: { t: number; label?: string; country?: string; source?: string; cell?: string; device?: string }[]
  recentErrors: { t: number; where?: string; msg?: string }[]
  /** When the hourly maintenance (rollup + prune, pg_cron) last ran, ms; null if it never has */
  maintLastAt: number | null
  /** The last day rolled into the daily totals, 'YYYY-MM-DD' (a US Eastern day from 0016, UTC before) */
  rolledThrough: string | null
  /** When these stats were computed (the cache, 0009; refreshed hourly at :00 since 0019), ms; null before 0009 */
  cachedAt: number | null
}

let client: SupabaseClient | null | undefined

export function supabase(): SupabaseClient | null {
  if (client !== undefined) return client
  const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim()
  const key = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined)?.trim()
  client = url && key ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'watched-admin' } }) : null
  return client
}

export async function currentSession(): Promise<Session | null> {
  const sb = supabase()
  if (!sb) return null
  const { data } = await sb.auth.getSession()
  return data.session
}

export async function sendMagicLink(email: string): Promise<string | null> {
  const sb = supabase()
  if (!sb) return 'Supabase is not configured for this build.'
  const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: `${location.origin}/admin` } })
  return error ? error.message : null
}

/**
 * A one-time code from the sign-in email. Unused while the project sends with Supabase's default mailer, whose
 * templates can't be edited (no {{ .Token }} in the email): see CODE_SIGN_IN in Admin.tsx.
 */
export async function verifyCode(email: string, token: string): Promise<string | null> {
  const sb = supabase()
  if (!sb) return 'Supabase is not configured for this build.'
  const { error } = await sb.auth.verifyOtp({ email, token, type: 'email' })
  return error ? error.message : null
}

/**
 * A failed sign-in link lands here as /admin#error=access_denied&error_code=otp_expired&error_description=…
 * (or ?error=… for the code flow). Returns the readable message and removes it from the address bar.
 */
export function takeAuthError(): string | null {
  const params = [new URLSearchParams(location.hash.replace(/^#/, '')), new URLSearchParams(location.search)]
  for (const p of params) {
    const desc = p.get('error_description') ?? p.get('error')
    if (!desc) continue
    history.replaceState(null, '', location.pathname)
    const code = p.get('error_code')
    if (code === 'otp_expired') return 'That sign-in link was already used or has expired. Send a new one. If links keep arriving already used (some mail scanners open them first), a second address can be added to the admin list.'
    return desc.replace(/\+/g, ' ')
  }
  return null
}

export async function signOut(): Promise<void> {
  await supabase()?.auth.signOut()
}

/**
 * Sessions, searches and shares counted as their events arrived, since the stored stats of `range` were computed
 * (admin_live, 0023), under the totals' keys. The stats cost seconds of database work, so they are computed hourly;
 * these come from counters and cost the same at any traffic.
 */
/** [hour start ms, searches, shares, tabs new that Eastern day, tabs active in the hour, time-lapse opens (0026;
 *  null from a database before it, and until the first hourly refresh after it)] */
export type LiveHour = [number, number, number, number, number, number | null]

export interface LiveCounts {
  range: Range
  /** The stored stats these continue: their cachedAt, ms */
  since: number
  /** When they were read, ms (the database's clock) */
  at: number
  search: number
  session: number
  share_action: number
  /** Time-lapse opens (0026). Null when the database does not count them for the whole time since the stats. */
  timelapse_open: number | null
  /** The same counts hour by hour, for the activity chart (0025). Null from a database before 0025, and until the
   *  first hourly refresh after it: the chart then stays as the stats have it. */
  hours: LiveHour[] | null
}

/** The database's state for the health line (admin_health, 0038). Times in ms, sizes in bytes; null: not recorded. */
export interface Health {
  /** The database's clock when it answered */
  at: number
  /** Every database on the server, as Supabase counts the plan's database size */
  dbBytes: number | null
  /** Raw events and tabs, with their indexes, at the last upkeep run (0037), and what they may take */
  rawBytes: number | null
  rawBudget: number | null
  /** The oldest raw event at that run */
  rawFrom: number | null
  /** When the space budget last dropped hours before their 48 (null: never) */
  cutAt: number | null
  /** The last upkeep run of the raw tables (:17 and :47) and its error */
  partsAt: number | null
  partsError: string | null
  /** The last hourly maintenance run (the rollups) */
  maintAt: number | null
  /** The last nightly backup (0039): when it finished, its data and the part read from the database that night (JSON
   *  text, bytes), the last night's error (null once a night succeeds), and whether the Worker has a key at all */
  backupAt: number | null
  backupBytes: number | null
  backupFetched: number | null
  backupError: string | null
  backupKey: boolean
  /** Visits and events turned away in the last 24 hours (0040: by the event buffer, or the database's overall limit) */
  missedVisits: number | null
  missedEvents: number | null
  /** The last hour's batches stored, and how many came through the buffer (null before 0040) */
  batches: number | null
  relayed: number | null
  /** The buffer's last call to the database (null: it has never called) */
  bufferAt: number | null
}

export type StatsResult = { ok: true; stats: AdminStats } | { ok: false; denied: boolean; message: string }

export async function fetchStats(range: Range): Promise<StatsResult> {
  const sb = supabase()
  if (!sb) return { ok: false, denied: false, message: 'Supabase is not configured for this build.' }
  let { data, error } = await sb.rpc('admin_stats', { p_range: range })
  // A statement timeout (57014) on a cold cache usually succeeds straight after, once the pages are in memory:
  // retry once here so the page doesn't need a second manual Refresh.
  if (error && isTimeout(error)) ({ data, error } = await sb.rpc('admin_stats', { p_range: range }))
  if (error) return { ok: false, denied: error.code === '42501' || /not allowed|permission/i.test(error.message), message: error.message }
  const stats = parseStats(data)
  return stats ? { ok: true, stats } : { ok: false, denied: false, message: 'Unexpected response.' }
}

/**
 * The live counts for a range. Null when the database has none to give: its counters do not cover the whole time since
 * the stored stats (the first hour after 0023, or stats over 5 hours old), or it is from before 0023. Undefined when
 * the request failed: the page keeps what it has.
 */
export async function fetchLive(range: Range): Promise<LiveCounts | null | undefined> {
  const sb = supabase()
  if (!sb) return null
  const { data, error } = await sb.rpc('admin_live', { p_range: range })
  if (error) return error.code === 'PGRST202' || error.code === '42883' ? null : undefined // no such function: before 0023
  return parseLive(data)
}

/**
 * The health line's numbers. Null when the database has no admin_health (before 0038): the page shows no line.
 * Undefined when the request failed: the page keeps what it has.
 */
export async function fetchHealth(): Promise<Health | null | undefined> {
  const sb = supabase()
  if (!sb) return null
  const { data, error } = await sb.rpc('admin_health')
  if (error) return error.code === 'PGRST202' || error.code === '42883' ? null : undefined
  return parseHealth(data)
}

/** Postgres query_canceled: the authenticated role's statement_timeout (exported for tests). */
export const isTimeout = (e: { code?: string; message?: string }): boolean => e.code === '57014' || /statement timeout/i.test(e.message ?? '')

const isObj =(v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
const numOrNull = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)

export interface Leg {
  n: number
  p50: number | null
  p90: number | null
}

function legsOf(v: unknown): Record<string, Leg> {
  if (!isObj(v)) return {}
  return Object.fromEntries(Object.entries(v).filter(([, x]) => isObj(x)).map(([k, x]) => [k, { n: num((x as Record<string, unknown>).n), p50: numOrNull((x as Record<string, unknown>).p50), p90: numOrNull((x as Record<string, unknown>).p90) }]))
}

/** Defensive parse of the RPC's JSON (exported for tests). */
export function parseStats(v: unknown): AdminStats | null {
  if (!isObj(v) || !RANGES.includes(v.range as Range)) return null
  const rec = (o: unknown): Record<string, number> => (isObj(o) ? Object.fromEntries(Object.entries(o).map(([k, x]) => [k, num(x)])) : {})
  const top: Record<string, Ranked> = {}
  if (isObj(v.top))
    for (const [k, rows] of Object.entries(v.top))
      if (Array.isArray(rows)) top[k] = rows.filter((r): r is [string, number] => Array.isArray(r) && typeof r[0] === 'string').map((r) => [r[0], num(r[1])])
  const r = isObj(v.results) ? v.results : {}
  const vi = isObj(v.vitals) ? v.vitals : {}
  const totals = rec(v.totals)
  const rd = isObj(v.recorded) ? v.recorded : {}
  const recorded = (k: 'search' | 'session') => (typeof rd[k] === 'number' ? num(rd[k]) : (totals[k] ?? 0))
  return {
    range: v.range as Range,
    generatedAt: num(v.generatedAt),
    from: numOrNull(v.from),
    bucket: v.bucket === 'day' ? 'day' : 'hour',
    totals,
    recorded: { search: recorded('search'), session: recorded('session') },
    dimTotals: rec(v.dimTotals),
    funnel: rec(v.funnel),
    series: Array.isArray(v.series) ? v.series.filter(Array.isArray).map((s) => [num(s[0]), num(s[1]), num(s[2]), num(s[3]), num(s[4])] as [number, number, number, number, number]) : [],
    top,
    results: { n: num(r.n), p50Ms: numOrNull(r.p50Ms), p90Ms: numOrNull(r.p90Ms), partial: num(r.partial), archiveFailed: num(r.archiveFailed), legs: legsOf(r.legs) },
    vitals: { n: num(vi.n), lcp: numOrNull(vi.lcp), inp: numOrNull(vi.inp), cls: numOrNull(vi.cls) },
    recentSearches: Array.isArray(v.recentSearches) ? (v.recentSearches.filter(isObj) as AdminStats['recentSearches']) : [],
    maintLastAt: numOrNull(v.maintLastAt),
    rolledThrough: typeof v.rolledThrough === 'string' ? v.rolledThrough : null,
    cachedAt: numOrNull(v.cachedAt),
    recentErrors: Array.isArray(v.recentErrors) ? (v.recentErrors.filter(isObj) as AdminStats['recentErrors']) : [],
  }
}

/** Defensive parse of admin_live's JSON (exported for tests): null unless it carries all three counts. */
export function parseLive(v: unknown): LiveCounts | null {
  if (!isObj(v) || !RANGES.includes(v.range as Range)) return null
  const n = (k: string): number | null => (typeof v[k] === 'number' && Number.isFinite(v[k]) && (v[k] as number) >= 0 ? (v[k] as number) : null)
  const [since, at, search, session, share] = [n('since'), n('at'), n('search'), n('session'), n('share_action')]
  if (since == null || at == null || search == null || session == null || share == null) return null
  const fin = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x)
  // Five numbers an hour, and from 0026 a sixth (time-lapse opens, or null). Anything after that is a later database's.
  const hours =
    Array.isArray(v.hours) && v.hours.every((h) => Array.isArray(h) && h.length >= 5 && h.slice(0, 5).every(fin))
      ? v.hours.map((h: unknown[]) => [...h.slice(0, 5), fin(h[5]) ? h[5] : null] as LiveHour)
      : null
  return { range: v.range as Range, since, at, search, session, share_action: share, timelapse_open: n('timelapse_open'), hours }
}

/**
 * The live counts, if they continue exactly these stats: the same range, counted from the moment these were computed.
 * Anything else (the hourly refresh landed in between, another range's answer) would count events twice or not at all.
 */
export function liveFor(stats: Pick<AdminStats, 'range' | 'cachedAt'>, live: LiveCounts | null): LiveCounts | null {
  return live && live.range === stats.range && stats.cachedAt != null && live.since === stats.cachedAt ? live : null
}

/** Defensive parse of admin_health's JSON (exported for tests): null without the database's clock. */
export function parseHealth(v: unknown): Health | null {
  if (!isObj(v)) return null
  const at = numOrNull(v.at)
  if (at == null) return null
  const n = (k: string): number | null => {
    const x = numOrNull(v[k])
    return x != null && x >= 0 ? x : null
  }
  return {
    at,
    dbBytes: n('dbBytes'),
    rawBytes: n('rawBytes'),
    rawBudget: n('rawBudget'),
    rawFrom: n('rawFrom'),
    cutAt: n('cutAt'),
    partsAt: n('partsAt'),
    partsError: typeof v.partsError === 'string' && v.partsError ? v.partsError : null,
    maintAt: n('maintAt'),
    backupAt: n('backupAt'),
    backupBytes: n('backupBytes'),
    backupFetched: n('backupFetched'),
    backupError: typeof v.backupError === 'string' && v.backupError ? v.backupError : null,
    backupKey: v.backupKey === true,
    missedVisits: n('missedVisits'),
    missedEvents: n('missedEvents'),
    batches: n('batches'),
    relayed: n('relayed'),
    bufferAt: n('bufferAt'),
  }
}
