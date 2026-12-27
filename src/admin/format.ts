/**
 * Number and time formats for the admin page. Times are US Eastern (the owner's clock, EST/EDT handled by Intl).
 * A daily bucket starts at Eastern midnight (from 0016) or UTC midnight (before): Eastern midnight is 04:00 or 05:00 UTC
 * the same date, so either way the bucket's UTC date is the day it counts, and it is labelled by that.
 */
import type { Health } from './api'
import { LOCALE_INFO, isLocale, localeForTag } from '../../api/_lib/i18n/locales'

const INT = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']

export const fmtInt = (n: number | null | undefined): string => (n == null || !Number.isFinite(n) ? '—' : INT.format(Math.round(n)))

export function fmtPct(f: number | null | undefined): string {
  if (f == null || !Number.isFinite(f)) return '—'
  const p = f * 100
  return `${p >= 10 || p === 0 ? Math.round(p) : p.toFixed(1)}%`
}

/**
 * One step of the sessions funnel: how many of the range's sessions reached it. The steps are not one chain (after a
 * report, opening a pass, expanding a photo and opening share are separate choices), so every step is shown as a share
 * of the same base, the sessions recorded in the range (owner), never of the step listed above it.
 */
export interface FunnelStage {
  key: string
  label: string
  n: number
}

/** Each step's share of `sessions` (null when there are none). */
export function funnelShares(stages: FunnelStage[], sessions: number): { stage: FunnelStage; share: number | null }[] {
  return stages.map((stage) => ({ stage, share: sessions > 0 ? stage.n / sessions : null }))
}

export const fmtSec =(ms: number | null | undefined): string => (ms == null || !Number.isFinite(ms) ? '—' : (ms / 1000).toFixed(2))

const pad = (n: number) => String(n).padStart(2, '0')

export const ADMIN_TZ = 'America/New_York'
const ET = new Intl.DateTimeFormat('en-US', { timeZone: ADMIN_TZ, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' })
/** Calendar fields of an instant on the admin clock (US Eastern). */
export function etParts(t: number): { y: number; mo: number; d: number; h: number; mi: number } {
  const v: Record<string, number> = {}
  for (const p of ET.formatToParts(new Date(t))) if (p.type !== 'literal') v[p.type] = Number(p.value)
  return { y: v.year, mo: v.month, d: v.day, h: v.hour % 24, mi: v.minute }
}
/** "EST" or "EDT" for an instant. */
export function etZone(t: number): string {
  const part = new Intl.DateTimeFormat('en-US', { timeZone: ADMIN_TZ, timeZoneName: 'short' }).formatToParts(new Date(t)).find((p) => p.type === 'timeZoneName')
  return part?.value ?? 'ET'
}

/** "NOV 08 14:00" (hour buckets) / "NOV 08" (days); `short` drops the date on hour ticks except at midnight. */
export function fmtBucket(t: number, bucket: 'hour' | 'day', short = false): string {
  if (bucket === 'day') {
    const d = new Date(t) // the day's own date, whether it began at Eastern or UTC midnight (see top)
    return `${MON[d.getUTCMonth()]} ${pad(d.getUTCDate())}`
  }
  const e = etParts(t)
  const day = `${MON[e.mo - 1]} ${pad(e.d)}`
  const hh = `${pad(e.h)}:00`
  if (short) return e.h === 0 ? day : hh
  return `${day} ${hh}`
}

export function fmtAgo(t: number, now = Date.now()): string {
  const s = Math.max(0, Math.round((now - t) / 1000))
  if (s < 60) return `${s} S AGO`
  const m = Math.round(s / 60)
  if (m < 60) return `${m} MIN AGO`
  const h = Math.round(m / 60)
  if (h < 48) return `${h} H AGO`
  return `${Math.round(h / 24)} D AGO`
}

export function fmtStamp(t: number): string {
  const e = etParts(t)
  return `${e.y}-${pad(e.mo)}-${pad(e.d)} ${pad(e.h)}:${pad(e.mi)} ${etZone(t)}`
}

/** 1, 2, 2.5, 5 × 10^k at or above `v`. */
export function niceMax(v: number): number {
  if (v <= 1) return 1
  const p = 10 ** Math.floor(Math.log10(v))
  for (const m of [1, 2, 2.5, 5, 10]) if (v <= m * p) return m * p
  return 10 * p
}

let regions: Intl.DisplayNames | null | undefined
export function countryName(cc: string | undefined): string {
  if (!cc) return '—'
  try {
    regions ??= new Intl.DisplayNames(['en'], { type: 'region' })
    return regions.of(cc.toUpperCase()) ?? cc.toUpperCase()
  } catch {
    return cc.toUpperCase()
  }
}

export const SOURCE_NAMES: Record<string, string> = {
  search: 'Typed search',
  example: 'Example chip',
  surprise: 'Surprise me',
  near_me: 'Near me',
  pin: 'Dropped pin',
  deep_link: 'Deep link',
  share_link: 'Share link',
  retry: 'Retry',
}

export const ACTION_NAMES: Record<string, string> = {
  copy_link: 'Copy link',
  x: 'Post to X',
  native: 'System share',
  save_png: 'Save PNG',
  copy_image: 'Copy image',
}

/** Where a time-lapse was opened from, and how it was shared (0022's events). */
export const TIMELAPSE_FROM_NAMES: Record<string, string> = { results: 'Row under the photos', viewer: 'Photo viewer', link: 'A shared link' }
export const TIMELAPSE_ACTION_NAMES: Record<string, string> = { video: 'Video saved', link: 'Link shared' }

/** Which Buy Me a Coffee link was pressed (0029's support_click.from, 0030 and 0034 add places; src/ui/results/Colophon.tsx). */
export const SUPPORT_FROM_NAMES: Record<string, string> = {
  welcome: 'Welcome back banner (on open)',
  bar_early: 'Bar under the photos (1st–2nd search)',
  bar: 'Bar on results (3rd search on)',
  share: 'Share sheet',
  results: 'End of the results',
  about: 'About · Support',
  timelapse: 'Time-lapse video',
  landing: 'Landing (returning)',
  computing: 'Computing screen',
  about_top: 'About · under the intro',
}

/**
 * Where a search's wait went (0031's results.legs; src/app/telemetry.ts searchLegs), in the order the page lists them:
 * the four waits a visitor sits through, which add up to first results, then the engine's own clocks, then links.
 */
export const LEG_NAMES: readonly [key: string, name: string][] = [
  ['t_report', 'UNTIL A REPORT IS IN HAND'],
  ['t_camera', 'THEN THE DWELL AND THE CAMERA'],
  ['t_settle', 'THEN THE FINAL REPORT'],
  ['t_hero', 'THEN THE LEAD PHOTO'],
  ['e_catalog', 'ENGINE · ORBIT CATALOG ARRIVES'],
  ['e_passes', 'ENGINE · PASS SEARCH'],
  ['e_archive', 'ENGINE · ARCHIVE ANSWERS'],
  ['e_photo', 'LEAD PHOTO · ASKED FOR TO READY'],
  ['ahead', 'LINKS · SEARCH BEGUN BEFORE THE SCREEN'],
]

export const DEVICE_NAMES: Record<string, string> = { desktop: 'Desktop', phone: 'Phone', tablet: 'Tablet' }

/**
 * Languages the app used to speak, by code: the stored days still count their tabs (nothing is deleted), so the page
 * names them and says they are over. Hindi was one from 2026-11-21 until Hungarian took its place on 2026-11-29 (0032),
 * Persian from 2026-11-21 until Thai took its place on 2026-12-01 (0033).
 */
export const RETIRED_LANGUAGES: Readonly<Record<string, string>> = { hi: 'Hindi', fa: 'Persian' }

/**
 * A tab's language (0027) by its English name: 'pt-BR' → 'Portuguese'; one the app no longer speaks as 'Hindi
 * (retired)'; an unknown code as it is.
 */
export function languageName(code: string): string {
  if (isLocale(code)) return LOCALE_INFO[code].english
  return RETIRED_LANGUAGES[code] ? `${RETIRED_LANGUAGES[code]} (retired)` : code
}

let languages: Intl.DisplayNames | null | undefined
/** A browser language (0028: a primary subtag, any language) by its English name: 'bn' → 'Bangla'; else the code. */
export function browserLanguageName(code: string): string {
  try {
    languages ??= new Intl.DisplayNames(['en'], { type: 'language', fallback: 'code' })
    return languages.of(code) ?? code
  } catch {
    return code
  }
}

/**
 * Whether the app has a translation for a browser language, by its own matcher (localeForTag), so 'zh' and 'pt' have
 * one, 'in' is Indonesian and Cantonese reads Traditional Chinese: `listed` (chosen for such a browser), `unlisted`
 * (translated, but reachable by ?hl= only until it is reviewed: such a browser still gets English) or `none`.
 */
export type Translation = 'listed' | 'unlisted' | 'none'
export function translationFor(code: string): Translation {
  const hit = localeForTag(code, false)
  return !hit ? 'none' : LOCALE_INFO[hit].listed ? 'listed' : 'unlisted'
}

export interface BrowserLangRow {
  code: string
  tabs: number
  /** Of them, the tabs that searched (never more than `tabs`: in 24H a tab can search in the range after it came) */
  searched: number
  translation: Translation
}

/** Tabs and the ones of them that searched, for a group of browser languages. */
export interface Reach {
  tabs: number
  searched: number
}

/**
 * The Browser languages section (0028): each browser language's tabs and how many of them searched (two lists, both
 * every value: admin_stats_compute keeps 200 of each), by tabs, and the same summed over the languages the app has a
 * translation for and over the ones it has none for. Its searched shares show what English costs.
 */
export function browserLangReach(tabs: [string, number][] | undefined, searched: [string, number][] | undefined): {
  rows: BrowserLangRow[]
  all: Reach
  translated: Reach
  untranslated: Reach
} {
  const did = new Map((searched ?? []).map(([v, n]) => [v, n]))
  const rows = (tabs ?? [])
    .filter(([v, n]) => v && n > 0)
    .map(([code, n]) => ({ code, tabs: n, searched: Math.min(n, did.get(code) ?? 0), translation: translationFor(code) }))
  const sum = (rs: BrowserLangRow[]): Reach => rs.reduce((a, r) => ({ tabs: a.tabs + r.tabs, searched: a.searched + r.searched }), { tabs: 0, searched: 0 })
  return { rows, all: sum(rows), translated: sum(rows.filter((r) => r.translation !== 'none')), untranslated: sum(rows.filter((r) => r.translation === 'none')) }
}

export const VERDICT_NAMES: Record<string, string> = { imaged: 'Watched', likely: 'Likely watched', could: 'Could have pointed here', overhead: 'Passed overhead' }

const ET_CLOCK = new Intl.DateTimeFormat('en-US', { timeZone: ADMIN_TZ, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
/** "14:03:27 EST": a moment to the second on the admin clock, for counts that change by the minute. */
export function fmtClock(t: number): string {
  return `${ET_CLOCK.format(new Date(t))} ${etZone(t)}`
}

/** How old the cached stats are: 'UPDATED JUST NOW' under a minute, else 'UPDATED 3 MIN AGO' (fmtAgo). */
export function fmtUpdated(cachedAt: number, now = Date.now()): string {
  return now - cachedAt < 60e3 ? 'UPDATED JUST NOW' : `UPDATED ${fmtAgo(cachedAt, now)}`
}

/** The hourly maintenance cron job hasn't run for over 2 hours (or never has). */
export function maintBehind(s: { maintLastAt: number | null; generatedAt: number }): boolean {
  return s.maintLastAt == null || s.generatedAt - s.maintLastAt > 2 * 3600e3
}

/** The Free plan's database size (Supabase, from 2026-12-12): the health line's measure. */
export const DB_PLAN_BYTES = 500 * 1024 * 1024
/** Past this share of the plan, the health line warns at the top of the page. */
export const DB_WARN_SHARE = 0.8
/** The raw tables' upkeep runs at :17 and :47 (0037): an hour and a half without a run means its cron job stopped. */
export const UPKEEP_LATE_MS = 90 * 60e3
/** The backup runs nightly at 07:37 UTC (worker/backup.ts): a day and a half without one means a night was missed. */
export const BACKUP_LATE_MS = 36 * 3600e3
/** The event buffer calls the database every 10 s while tabs send events (worker/eventQueue.ts), and keeps a batch an
 *  hour at most: a quarter of that without a call means it cannot reach the database, or has been switched off. */
export const BUFFER_LATE_MS = 15 * 60e3

const MIB = 1024 * 1024
/** "142 MB": sizes as Supabase's usage page gives them, in units of 1024² bytes. */
export const fmtMB = (bytes: number): string => `${INT.format(Math.round(bytes / MIB))} MB`

/**
 * The health line (admin_health, 0038): what the page shows at its foot, and the warnings for its top. Each part says
 * exactly what the database recorded; a part it has not recorded yet is left out. Sizes and the hours kept are as of
 * the last upkeep run, which measured them; ages are from `now`, so they keep up while the page stays open. Whether
 * something is late is judged at `h.at`, when the database was asked: numbers read 20 minutes ago say nothing about
 * the last 20 minutes, and judged against the page's clock they warned of a stopped buffer on any tab left open
 * (2026-12-20). The page asks again every 30 s, so a warning comes within one poll of the real thing.
 */
export function healthView(h: Health, now = h.at): { items: string[]; warnings: string[] } {
  const items: string[] = []
  const late = (t: number, ms: number) => h.at - t > ms
  const warnings: string[] = []
  if (h.dbBytes != null) {
    items.push(`DATABASE ${fmtMB(h.dbBytes)} OF ${fmtMB(DB_PLAN_BYTES)}`)
    if (h.dbBytes >= DB_WARN_SHARE * DB_PLAN_BYTES)
      warnings.push(
        `THE DATABASE IS AT ${fmtMB(h.dbBytes)} OF THE FREE PLAN'S ${fmtMB(DB_PLAN_BYTES)}. Past it, Supabase can make the database read-only, and events stop being recorded. Raw events keep to their own ${h.rawBudget != null ? fmtMB(h.rawBudget) : 'budget'}: see what else grew in Supabase (Database, Tables, by size).`,
      )
  }
  if (h.rawBytes != null) {
    const kept = h.rawFrom != null ? ` · ${Math.max(0, Math.floor(((h.partsAt ?? h.at) - h.rawFrom) / 3600e3))} H KEPT` : ''
    items.push(`RAW EVENTS ${fmtMB(h.rawBytes)}${h.rawBudget != null ? ` OF ${fmtMB(h.rawBudget)}` : ''}${kept}`)
    items.push(h.cutAt == null ? 'NONE DROPPED EARLY FOR SPACE' : `HOURS DROPPED EARLY FOR SPACE ${fmtAgo(h.cutAt, now)}`)
  }
  if (h.partsAt != null) {
    items.push(`UPKEEP ${fmtAgo(h.partsAt, now)}`)
    if (late(h.partsAt, UPKEEP_LATE_MS))
      warnings.push(
        `RAW-EVENT UPKEEP LAST RAN ${fmtAgo(h.partsAt, now)}. It runs at :17 and :47 and makes the next hours' tables; without it, old hours are not dropped. Check the watched-events-partitions and watched-events-maintain cron jobs.`,
      )
  }
  if (h.partsError)
    warnings.push(`RAW-EVENT UPKEEP FAILED: ${h.partsError}. Old hours are not dropped until a run succeeds (:17 and :47).`)
  // The nightly backup (0039): from the night the Worker has a key.
  if (!h.backupKey) {
    if (h.backupAt == null) items.push('NIGHTLY BACKUP NOT SET UP')
  } else if (h.backupAt == null) {
    items.push('NO BACKUP YET')
  } else {
    const read = h.backupFetched != null ? ` (${fmtMB(h.backupFetched)} READ)` : ''
    items.push(`BACKUP ${fmtAgo(h.backupAt, now)}${h.backupBytes != null ? ` · ${fmtMB(h.backupBytes)}${read}` : ''}`)
    if (late(h.backupAt, BACKUP_LATE_MS) && !h.backupError)
      warnings.push(`NO BACKUP FOR ${fmtAgo(h.backupAt, now).replace(' AGO', '')}. It runs nightly at 07:37 UTC from the Worker; check its cron and the BACKUPS bucket.`)
  }
  if (h.backupError) warnings.push(`THE LAST NIGHTLY BACKUP FAILED: ${h.backupError}. The nights before it are kept.`)
  // How events reach the database (0040): through the buffer once the Worker has its key, else straight, as before.
  if (h.batches != null) {
    // Floored, so that 100% means every one.
    const pct = h.relayed != null && h.batches > 0 ? (h.relayed >= h.batches ? 100 : Math.floor((h.relayed / h.batches) * 100)) : null
    const share = pct != null ? ` · ${pct}% OF THE HOUR'S BATCHES` : ''
    items.push(h.bufferAt == null ? 'EVENTS SENT STRAIGHT, NO BUFFER' : `EVENT BUFFER ${fmtAgo(h.bufferAt, now)}${share}`)
    if (h.bufferAt != null && late(h.bufferAt, BUFFER_LATE_MS))
      warnings.push(
        `THE EVENT BUFFER LAST REACHED THE DATABASE ${fmtAgo(h.bufferAt, now)}. Events wait there an hour at most, then are dropped and counted as missed. If EVENTS_DIRECT is 1 in the Worker's settings, that is why; otherwise check the Worker's key (scripts/worker-key.sh).`,
      )
  }
  if (h.missedVisits != null && h.missedEvents != null)
    items.push(
      h.missedVisits || h.missedEvents
        ? `MISSED IN 24 H: ${fmtInt(h.missedVisits)} ${h.missedVisits === 1 ? 'VISIT' : 'VISITS'}, ${fmtInt(h.missedEvents)} ${h.missedEvents === 1 ? 'EVENT' : 'EVENTS'}`
        : 'NONE MISSED IN 24 H',
    )
  return { items, warnings }
}
