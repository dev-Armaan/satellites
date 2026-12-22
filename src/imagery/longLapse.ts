/**
 * The long time-lapse's frames: fifteen kilometres around a place, one photo about every three years since the 1980s,
 * all from the same season: Landsat, and from SHARP_FROM on Sentinel-2. (The yearly one, since 2015, is timelapse.ts.)
 *
 * Why it works the way it does (measured on forty places, 2026-12-21):
 *
 *  - Three light searches at once list the place's scenes, and they ask only for scenes whose footprint CONTAINS the
 *    square: a scene that ends inside it leaves a black corner. The years are split so that no search overflows the
 *    archive's 1000 a page, as one did over deserts, which then seemed to begin in 1995.
 *  - Landsat 7 after 30 May 2003 is left out: its scan-line corrector failed and every picture since is striped.
 *  - One frame every three years, not one a year: before 2013 a place was photographed every 16 days at best, and
 *    over cloudy places a clear look a year is not there. Each frame may come from the year either side.
 *  - One season for the whole loop, whatever the place (planLong): over forty years the change is on the ground, and
 *    a winter among summers hides it. It is the 90 days in which the most frames can be clear; between seasons as good,
 *    the one a month after the highest sun, so shadows are short and the last snow is gone (centred on midsummer
 *    itself, Tromsø's frames went in and out of snow). War zones and glaciers keep the season they
 *    have in the yearly loop (seasonRegions.ts).
 *  - The first candidate of a frame is nearly always the one kept, so its picture is fetched WITH its cloud mask
 *    rather than after it: a loop waits for one round of requests, not three. A mask that says no is acted on at once. Over cloudy places, where the first
 *    is often not, the masks of all the candidates are asked for at once and then one picture.
 *  - A few pictures can be slow. Once WAIT_MS have passed and nearly all are in, the loop plays without the rest.
 *  - A place's work is kept as it goes (LongRun): the results' pair of pictures and the player share the scene list
 *    and every answer already in.
 *  - The square is 15 km (owner, 2026-12-21; it was 22): a visitor looks for one place, and in 22 km it was hard to
 *    find. Tighter than this, 30 m pixels show as a blur: the yearly loop's 10 km would be 333 of them. It also lies
 *    inside more scenes (Leeds, at a corner of four, had 6 frames to choose from at 22 km and 14 at 15).
 *  - Landsat has seen 30 m in every one of its years, so its 2026 is as soft as its 1984, which read as a fault of ours
 *    (owner, 2026-12-21). From SHARP_FROM a frame is a Sentinel-2 photo, 10 m a pixel, where a clear one of the season
 *    covers the square, joined from neighbouring tiles where it must be (sharpPasses.ts); the Landsat scenes are still
 *    behind it. Both archives are surface reflectance, so the frames match with the tones the Landsats match
 *    with. They are found by one more search, once the season is known; a slow answer is not waited for (SHARP_MS).
 *  - A Sentinel-2 picture is 1000 px, 15 m each: about what a laptop's square shows, half the bytes of its own 1500,
 *    and the archive answers a dozen of them sooner. The results' pair shows it far smaller and asks for PAIR_PX.
 *  - The pair is begun during the search (pairAhead; owner, 2026-12-22: it came 5 to 8 s after the results). Its three
 *    waits, the lists, the masks and the photos, overlap the search's own.
 *  - The archive answers a page's requests a few at a time: asked for every other candidate at once, four slots queued
 *    everything behind forty masks (Houston took 22 s). So a slot asks about two more days, then the rest.
 *  - Every Landsat picture is asked for at the archive's own pixels (500 of 30 m): the archive copies them with no resampling,
 *    and a larger picture would hold nothing more.
 *
 * Requests go from the browser to Planetary Computer and nowhere else. A request that times out is not asked again.
 */
import { mosaicDate } from '@/lib/geoCore'
import type { LatLon } from '@/types'
import { PC_STAC_SEARCH } from './endpoints'
import { lapseJob } from './lapseClient'
import { matchLut, oddness, sharedTone, spread, usualLook, veiled, type FrameLook } from './lapseTone'
import type { Look, SquareMask } from './lapseWork'
import { sharpenSigma } from '../../api/_lib/tone'
import { fetchJson, throwIfAborted } from './net'
import { pcCropUrl, pcSquareMaskUrl } from './pcCrop'
import { GLACIER_SEASONS, seasonRegionAt, type SeasonName } from './seasonRegions'
import { sharpPasses, type TileItem } from './sharpPasses'
import { SEASON_HALF_DAYS, type Frame, type Scene, type Slot, type Timelapse, type TimelapseProgress } from './timelapse'

const COLLECTION = 'landsat-c2-l2'
const SHARP = 'sentinel-2-l2a'
const DAY = 86_400_000
const YEAR = 365.25 * DAY
/** Half the side of every frame, km. */
export const LONG_HALF_KM = 7.5
/** The frames' side: a square in Landsat's own 30 m pixels. */
export const longPx = (halfKm: number) => Math.round((halfKm * 2000) / 30)
/** The first year whose frame may be a Sentinel-2 photo: its first year of steady coverage. */
export const SHARP_FROM = 2016
/** A Sentinel-2 frame's side, px. */
export const SHARP_PX = 1000
/**
 * …and in the results' pair, where it is at most some 200 points wide: the archive draws it in about half the time.
 * The player asks for its own.
 */
export const PAIR_PX = 600
/** How long the search for Sentinel-2 scenes is waited for, ms. */
const SHARP_MS = 4_000
/** Sentinel-2 scenes asked about for one frame, and Landsat ones kept behind them. */
const SHARP_CANDIDATES = 5
const BEHIND = 3
/** Years between frames. */
export const STEP_YEARS = 3
/** Fewer frames than this, or a shorter span, and the place has no long time-lapse: the yearly one plays. */
export const MIN_LONG_FRAMES = 5
export const MIN_LONG_YEARS = 18
/** Scene cloud above which a scene is not listed, %. */
const MAX_SCENE_CLOUD = 40
/** Candidates kept for one frame. */
const CANDIDATES = 5

// ── Listing ────────────────────────────────────────────────────────────────────────────────

const FIELDS = ['id', 'properties.datetime', 'properties.eo:cloud_cover', 'properties.platform', 'properties.landsat:wrs_path', 'properties.landsat:wrs_row', '-links', '-assets', '-geometry', '-bbox', '-stac_extensions', '-stac_version', '-collection', '-type'].join(',')
/** The searches' years; no Landsat 7 in the later two. */
const ERAS: readonly { from: string; to?: string; seven: boolean }[] = [
  { from: '1982-08-01T00:00:00Z', to: '2003-05-30T23:59:59Z', seven: true },
  { from: '2003-05-31T00:00:00Z', to: '2018-12-31T23:59:59Z', seven: false },
  { from: '2019-01-01T00:00:00Z', seven: false },
]
const round4 = (n: number) => Math.round(n * 1e4) / 1e4

/** "The scene's footprint contains the square", for a search's filter. */
function covering({ lat, lon }: LatLon, halfKm: number) {
  const a = (halfKm + 0.3) / 110.57
  const o = a / Math.max(0.05, Math.cos((lat * Math.PI) / 180))
  // A square across the antimeridian is no polygon the archive takes: the point, and the mask finds what is missing.
  const inside = Math.abs(lon) + o < 180
  const ring = [
    [lon - o, lat - a],
    [lon + o, lat - a],
    [lon + o, lat + a],
    [lon - o, lat + a],
    [lon - o, lat - a],
  ].map((p) => p.map(round4))
  return {
    ring,
    op: inside ? 's_contains' : 's_intersects',
    args: [{ property: 'geometry' }, inside ? { type: 'Polygon', coordinates: [ring] } : { type: 'Point', coordinates: [round4(lon), round4(lat)] }],
  }
}

/** The searches that list a place's scenes. */
export function longSearchUrls(place: LatLon, now: number, halfKm = LONG_HALF_KM): string[] {
  const { op, args } = covering(place, halfKm)
  const covers = { op, args }
  return ERAS.map((era) => {
    const args: unknown[] = [
      covers,
      { op: '<', args: [{ property: 'eo:cloud_cover' }, MAX_SCENE_CLOUD] },
      { op: '=', args: [{ property: 'landsat:collection_category' }, 'T1'] },
    ]
    if (!era.seven) args.push({ op: '<>', args: [{ property: 'platform' }, 'landsat-7'] })
    const q = new URLSearchParams({
      collections: COLLECTION,
      datetime: `${era.from}/${era.to ?? new Date(now).toISOString().slice(0, 19) + 'Z'}`,
      limit: '1000',
      fields: FIELDS,
      'filter-lang': 'cql2-json',
      filter: JSON.stringify({ op: 'and', args }),
    })
    return `${PC_STAC_SEARCH}?${q}`
  })
}

interface LightItem {
  id: string
  properties?: Record<string, unknown>
}

export function longSceneOf(item: LightItem): Scene | null {
  const p = item.properties ?? {}
  const t = Date.parse(String(p.datetime ?? ''))
  const cloud = Number(p['eo:cloud_cover'])
  const path = Number(p['landsat:wrs_path'])
  const sat = /^landsat-(\d)$/.exec(String(p.platform ?? ''))?.[1]
  if (!item.id || !sat || !Number.isFinite(t) || !Number.isFinite(cloud) || cloud < 0 || !Number.isFinite(path)) return null
  return { id: item.id, t, cloud, tile: `${path}/${String(p['landsat:wrs_row'] ?? '')}`, orbit: path, platform: `Landsat ${sat}` }
}

/** The search for the Sentinel-2 scenes of some years' season: every year in one request. */
export function sharpSearchUrl(place: LatLon, day: number, years: readonly number[], now: number, halfKm = LONG_HALF_KM): string {
  const at = (t: number) => new Date(Math.min(t, now)).toISOString().slice(0, 19) + 'Z'
  const seasons = years.map((y) => {
    const mid = midSeason(y, day)
    const edge = (op: string, t: number) => ({ op, args: [{ property: 'datetime' }, at(t)] })
    return { op: 'and', args: [edge('>=', mid - SEASON_HALF_DAYS * DAY), edge('<=', mid + SEASON_HALF_DAYS * DAY)] }
  })
  // Every tile that touches the square: a pass may need several to cover it (sharpPasses.ts).
  const args = [{ op: 's_intersects', args: covering(place, halfKm).args }, { op: '<', args: [{ property: 'eo:cloud_cover' }, MAX_SCENE_CLOUD] }, seasons.length > 1 ? { op: 'or', args: seasons } : seasons[0]]
  const q = new URLSearchParams({
    collections: SHARP,
    limit: '1000',
    fields: FIELDS.replace(',-geometry', ',geometry').replace('landsat:wrs_path', 's2:mgrs_tile').replace('landsat:wrs_row', 'sat:relative_orbit'),
    'filter-lang': 'cql2-json',
    filter: JSON.stringify({ op: 'and', args }),
  })
  return `${PC_STAC_SEARCH}?${q}`
}

async function listSharp(place: LatLon, day: number, years: readonly number[], now: number, halfKm: number, signal?: AbortSignal): Promise<Scene[]> {
  const page = await fetchJson<{ features?: TileItem[] }>(sharpSearchUrl(place, day, years, now, halfKm), { signal, timeoutMs: SHARP_MS, retries: 0, retryTimeouts: false })
  return sharpPasses(page.features ?? [], place, covering(place, halfKm).ring)
}

async function listLong(place: LatLon, now: number, halfKm: number, signal?: AbortSignal): Promise<Scene[]> {
  const pages = await Promise.all(
    longSearchUrls(place, now, halfKm).map((url) => fetchJson<{ features?: LightItem[] }>(url, { signal, timeoutMs: 12_000, retries: 1, retryTimeouts: false })),
  )
  return pages.flatMap((p) => (p.features ?? []).flatMap((f) => longSceneOf(f) ?? []))
}

// ── Planning (pure) ────────────────────────────────────────────────────────────────────────

const dayOf = (t: number) => {
  const d = new Date(t)
  return (t - Date.UTC(d.getUTCFullYear(), 0, 1)) / DAY
}
const dayGap = (a: number, b: number) => Math.min(Math.abs(a - b), 365 - Math.abs(a - b))
/** The middle of a year's season, ms. */
const midSeason = (year: number, day: number) => Date.UTC(year, 0, 1) + day * DAY
export const isSharp = (s: Scene) => s.platform.startsWith('Sentinel')
/** The sun's height at noon a month before a day of the year, degrees: how warm and snowless the ground is by then. */
const summer = (lat: number, day: number) => 90 - Math.abs(lat - 23.44 * Math.sin((2 * Math.PI * (day - 30 - 80)) / 365))
/** A candidate this cheap (cloud %, plus what slotsFor adds) is likely clear, this cheap possibly. */
const LIKELY = 14
const POSSIBLE = 30
/**
 * A place with fewer than CLEAN_FEW periods whose best scene is this free of cloud (%) is under cloud in all of them:
 * Singapore and Honolulu have none, and 60 masks later no loop. The yearly version starts at once there instead.
 */
const CLEAN = 5
const CLEAN_FEW = 3

export interface LongPlan {
  /** Oldest first; `key` is the year the frame stands for */
  slots: Slot[]
  /** War zones and glaciers: the season, which the caption names */
  season?: SeasonName
  /** The middle day of the loop's season */
  day: number
  /** Half the side of the square, km */
  halfKm: number
  /** When the likely clear frames were taken (their first candidates), ms */
  likely: number[]
  /** Whether the archive's cloud figures leave it a chance at all (hopeful) */
  worth: boolean
  /** A glacier's loop: the archive's mask reads much of the ice as cloud, whatever the weather */
  ice: boolean
}

/** The frames a season would give: every third year back from its latest one, each scene at its cost (lower is better). */
function slotsFor(scenes: readonly Scene[], day: number, now: number, mainPath: number | undefined): { year: number; list: { s: Scene; cost: number }[] }[] {
  const y = new Date(now).getUTCFullYear()
  const mid = (year: number) => midSeason(year, day)
  const last = mid(y) <= now ? y : y - 1
  const slots = new Map<number, { s: Scene; cost: number }[]>()
  for (const s of scenes) {
    if (dayGap(dayOf(s.t), day) > SEASON_HALF_DAYS) continue
    // The season's year, which a season across New Year does not share with the calendar.
    const year = Math.round((s.t - mid(last)) / YEAR) + last
    const k = Math.max(0, Math.round((last - year) / STEP_YEARS))
    const aim = last - k * STEP_YEARS
    const cost = s.cloud + 4 * Math.abs(year - aim) + (s.orbit === mainPath ? 0 : 2)
    const list = slots.get(aim)
    if (list) list.push({ s, cost })
    else slots.set(aim, [{ s, cost }])
  }
  return [...slots].map(([year, list]) => ({ year, list: list.sort((a, b) => a.cost - b.cost || a.s.t - b.s.t) })).sort((a, b) => a.year - b.year)
}

export function planLong(scenes: readonly Scene[], place: LatLon, now: number, halfKm = LONG_HALF_KM): LongPlan {
  const paths = new Map<number, number>()
  for (const s of scenes) paths.set(s.orbit, (paths.get(s.orbit) ?? 0) + 1)
  const mainPath = [...paths].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0]
  const region = seasonRegionAt(place)
  let day = region?.day ?? 0
  if (!region) {
    let best = -Infinity
    for (let d = 8; d < 365; d += 12) {
      // A frame likely clear counts whole, one that may be clear half; a low sun takes away up to a few of them.
      let worth = 0
      for (const { list } of slotsFor(scenes, d, now, mainPath)) worth += list[0].cost <= LIKELY ? 1 : list[0].cost <= POSSIBLE ? 0.5 : 0.1
      const sun = summer(place.lat, d)
      const score = worth - Math.max(0, 62 - sun) / 7 - (90 - sun) / 100
      if (score > best) {
        best = score
        day = d
      }
    }
  }
  const found = slotsFor(scenes, day, now, mainPath)
  const slots = found.map(({ year, list }) => {
    const candidates = list.slice(0, CANDIDATES).map((c) => c.s)
    return { key: String(year), candidates, inSeason: candidates.length }
  })
  const likely = found.flatMap(({ list }) => (list[0].cost <= LIKELY ? [list[0].s.t] : []))
  const ice = region === GLACIER_SEASONS.north || region === GLACIER_SEASONS.south
  const worth = ice || slots.filter((s) => s.candidates[0].cloud <= CLEAN).length >= CLEAN_FEW
  return { slots, day, halfKm, likely, worth, ice, ...(region && { season: region.season }) }
}

/**
 * The plan with Sentinel-2 scenes in front, in the years that have them: the least cloudy of that year's season, from
 * the commonest tile and orbit when it can be, so the satellite looks from the same side.
 */
export function withSharp(plan: LongPlan, scenes: readonly Scene[]): LongPlan {
  const side = (s: Scene) => `${s.tile}/${s.orbit}`
  const count = new Map<string, number>()
  for (const s of scenes) count.set(side(s), (count.get(side(s)) ?? 0) + 1)
  const usual = [...count].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0]?.[0]
  const cost = (s: Scene) => s.cloud + (side(s) === usual ? 0 : 2)
  const slots = plan.slots.map((slot) => {
    const mid = midSeason(Number(slot.key), plan.day)
    const own = scenes.filter((s) => Math.abs(s.t - mid) <= SEASON_HALF_DAYS * DAY).sort((a, b) => cost(a) - cost(b) || a.t - b.t)
    if (Number(slot.key) < SHARP_FROM || !own.length) return slot
    const candidates = [...own.slice(0, SHARP_CANDIDATES), ...slot.candidates.slice(0, BEHIND)]
    return { ...slot, candidates, inSeason: candidates.length }
  })
  return { ...plan, slots }
}

/** Can frames of these times be a long time-lapse? */
export function longEnough(times: readonly number[]): boolean {
  return times.length >= MIN_LONG_FRAMES && (Math.max(...times) - Math.min(...times)) / YEAR >= MIN_LONG_YEARS
}

// ── A place's work, kept as it goes ────────────────────────────────────────────────────────

/** Ground a frame must show; the results' pair, two pictures and nothing to compare them with, asks for more. */
const MIN_CLEAR = 0.9
const GOOD_CLEAR = 0.95
const PAIR_CLEAR = 0.97
/**
 * Sentinel-2 comes by every few days, so there is usually a day without a cloud: a nearly clear one is not enough,
 * unless the whole 110 km tile has next to no cloud (%): then what the mask calls cloud is a city's bright roofs
 * (8 % of Houston on every clear day).
 */
const SHARP_CLEAR = 0.985
const CLOUDLESS = 1
const PAIR_BLINDED = 0.05
/** The old picture's spread of tones (of 255) under which it may be haze: clear land in the archive spreads 45 to 85 */
const PAIR_SPREAD = 40
const MAX_OUTSIDE = 0.02
/** …and of a Sentinel-2 picture that may be black: its darkest sea is (its mask alone says what lies outside). */
const MAX_BLACK = 0.6
/** Masks this close, three of them, are bright ground read as cloud (timelapse.ts firstClear), if they show this much. */
const SAME_GROUND = 0.03
const MIN_GROUND = 0.6
/** Over a glacier a clear day's mask calls about half the square cloud (Aletsch 0.45–0.62): this much is a clear look. */
const ICE_CLEAR = 0.45
/** Scene cloud up to which a candidate's picture is fetched before its mask has been seen, %. */
const TRUSTED_CLOUD = 8
/** The pair's oldest photo not in after this long: the next years' is begun too, ms. */
const SLOW_MS = 1_200
/** One request's deadline, ms. */
const ASK_MS = 12_000
/** Slots asked about at once. */
const AT_ONCE = 8
/** After this long, with this share of the slots answered, the rest are not waited for. */
const WAIT_MS = 9_000
const ENOUGH = 0.8

/** A frame judged good: its measurements, its bytes and its small picture. */
export interface Shot extends Look, SquareMask {
  scene: Scene
}

/** What the engine asks the archive, replaceable in tests. */
export interface LongDeps {
  list: (place: LatLon, now: number, halfKm: number, signal?: AbortSignal) => Promise<Scene[]>
  /** The Sentinel-2 scenes of these years' season (its middle day) */
  sharp: (place: LatLon, day: number, years: readonly number[], now: number, halfKm: number, signal?: AbortSignal) => Promise<Scene[]>
  mask: (scene: Scene, place: LatLon, halfKm: number, signal?: AbortSignal) => Promise<SquareMask>
  /** `px`: the side of a Sentinel-2 picture (a Landsat one has its own pixels) */
  look: (scene: Scene, place: LatLon, halfKm: number, signal: AbortSignal | undefined, px: number) => Promise<Look>
  develop: (shot: Shot, lut: Uint8ClampedArray[], tone: ReturnType<typeof sharedTone>, sigma: number, signal?: AbortSignal) => Promise<Blob>
}

const deadline = (signal?: AbortSignal) => {
  const ctl = new AbortController()
  const stop = () => ctl.abort()
  const timer = setTimeout(stop, ASK_MS)
  signal?.addEventListener('abort', stop, { once: true })
  return { signal: ctl.signal, done: () => (clearTimeout(timer), signal?.removeEventListener('abort', stop)) }
}

/** One question with its own deadline; a failure is "can't say", an abort is an abort. */
async function ask<T>(fn: (signal: AbortSignal) => Promise<T>, signal?: AbortSignal): Promise<T | undefined> {
  throwIfAborted(signal)
  const d = deadline(signal)
  try {
    return await fn(d.signal)
  } catch (err) {
    if (signal?.aborted) throw err
    return undefined
  } finally {
    d.done()
  }
}

const idsOf = (s: Scene) => s.parts ?? [s.id]
const collectionOf = (s: Scene) => (isSharp(s) ? SHARP : COLLECTION)

const realDeps: LongDeps = {
  list: listLong,
  sharp: listSharp,
  mask: (scene, place, halfKm, signal) => lapseJob({ kind: 'mask', urls: idsOf(scene).map((id) => pcSquareMaskUrl(collectionOf(scene), id, place, halfKm)) }, signal),
  look: (scene, place, halfKm, signal, px) =>
    lapseJob({ kind: 'look', urls: idsOf(scene).map((id) => pcCropUrl(collectionOf(scene), id, place, { halfSizeKm: halfKm, px: isSharp(scene) ? px : longPx(halfKm) }).replace(/\.png\?/, '.jpg?')) }, signal),
  develop: (shot, lut, tone, sigma, signal) => lapseJob({ kind: 'develop', raw: shot.raw, lut, tone, sigma }, signal),
}

/** Questions about a place's scenes, each asked once: "can't say" is undefined, and may be asked again. */
interface Asked {
  mask: (scene: Scene) => Promise<SquareMask | undefined>
  look: (scene: Scene) => Promise<Look | undefined>
}

/**
 * The frame of one slot: the first candidate clear at the place, with its picture; undefined when none is.
 * `fit`: what else the picture must be, by its mask (the results' pair is stricter). `eager`: ask for every candidate's
 * mask with the first one's (small, and the first of an old frame is cloudy at the place about every other time).
 * `doubt`: told when the first candidate will not do.
 */
async function choose(slot: Slot, ice: boolean, asked: Asked, fit: (m: SquareMask) => boolean = () => true, eager = false, doubt?: () => void): Promise<Shot | undefined> {
  const whole = (scene: Scene, got: Look) => got.look.empty <= (isSharp(scene) ? MAX_BLACK : MAX_OUTSIDE)
  const picture = async (scene: Scene, mask: SquareMask): Promise<Shot | undefined> => {
    const got = await asked.look(scene)
    return got && whole(scene, got) ? { scene, ...mask, ...got } : undefined
  }
  const usable = (m: SquareMask | undefined): m is SquareMask => !!m && m.outside <= MAX_OUTSIDE && fit(m)
  // Sentinel-2's classes know ice from cloud; Landsat's do not (ICE_CLEAR).
  const goodFor = (s: Scene) => (isSharp(s) ? (s.cloud <= CLOUDLESS ? MIN_CLEAR : SHARP_CLEAR) : ice ? ICE_CLEAR : GOOD_CLEAR)
  const least = ice ? ICE_CLEAR : MIN_CLEAR
  const seen: { scene: Scene; mask: SquareMask }[] = []
  // A Sentinel-2 photo that will do goes before a Landsat one a little clearer: sharp years with a soft one among them
  // look like a fault. Cloud does too, so "will do" is no less than it is for any frame.
  const will = (c: (typeof seen)[number]) => isSharp(c.scene) && c.mask.clear >= MIN_CLEAR
  let rest = slot.candidates
  if (eager) for (const scene of rest) void asked.mask(scene).catch(() => undefined)
  if (rest[0]?.cloud <= TRUSTED_CLOUD) {
    const [scene] = rest
    // Its picture is asked for with its mask, but not waited for when the mask says no: a cloudy first scene used to
    // hold the next ones back by the 2 or 3 s its useless picture took.
    void asked.look(scene).catch(() => undefined)
    const mask = await asked.mask(scene)
    if (usable(mask)) {
      if (mask.clear >= goodFor(scene)) {
        const shot = await picture(scene, mask)
        if (shot) return shot
      }
      seen.push({ scene, mask })
    }
    rest = rest.slice(1)
  }
  doubt?.()
  // Two more days first, where there are many to ask about (withSharp); elsewhere the few there are, at once.
  const batches = isSharp(slot.candidates[0]) ? [rest.slice(0, 2), rest.slice(2)] : [rest]
  for (const batch of batches) {
    // Read in the candidates' order: the first good one is taken as soon as those before it have answered.
    const masks = batch.map(asked.mask)
    for (const m of masks) m.catch(() => undefined)
    let good = false
    for (let i = 0; i < batch.length; i++) {
      const mask = await masks[i]
      if (!usable(mask)) continue
      seen.push({ scene: batch[i], mask })
      if (mask.clear < goodFor(batch[i])) continue
      good = true
      if (!isSharp(batch[i]) && seen.some(will)) continue
      const shot = await picture(batch[i], mask)
      if (shot) return shot
    }
    if (good) break
  }
  const ground = (m: SquareMask) => m.clear >= MIN_GROUND && seen.filter((o) => Math.abs(o.mask.clear - m.clear) <= SAME_GROUND).length >= 3
  const ranked = [
    ...seen.filter((c) => c.mask.clear >= goodFor(c.scene)),
    ...seen.filter((c) => c.mask.clear < goodFor(c.scene) && (c.mask.clear >= least || ground(c.mask))).sort((a, b) => b.mask.clear - a.mask.clear),
  ]
  const order = [...ranked.filter(will), ...ranked.filter((c) => !will(c))]
  for (const c of order.slice(0, 3)) {
    const shot = await picture(c.scene, c.mask)
    if (shot) return shot
  }
  return undefined
}

/** One place's scene list and judged frames, shared by the results' pair and the player. */
class LongRun {
  private readonly ctl = new AbortController()
  private listed?: Promise<LongPlan>
  private planned?: Promise<LongPlan>
  private readonly shots = new Map<string, Promise<Shot | undefined>>()
  private readonly answers = new Map<string, Promise<unknown>>()
  constructor(
    readonly place: LatLon,
    readonly now: number,
    readonly deps: LongDeps,
  ) {}

  plan(): Promise<LongPlan> {
    this.planned ??= this.makePlan()
    this.planned.catch(() => (this.planned = undefined)) // asked again on Try again
    return this.planned
  }

  /** The plan before the Sentinel-2 scenes are in: the frames before SHARP_FROM are already final. */
  early(): Promise<LongPlan> {
    this.listed ??= this.deps.list(this.place, this.now, LONG_HALF_KM, this.ctl.signal).then((scenes) => planLong(scenes, this.place, this.now))
    this.listed.catch(() => (this.listed = undefined))
    return this.listed
  }

  private async makePlan(): Promise<LongPlan> {
    const plan = await this.early()
    const years = plan.slots.map((s) => Number(s.key)).filter((y) => y >= SHARP_FROM)
    if (!plan.worth || !years.length) return plan
    const sharp = await this.deps.sharp(this.place, plan.day, years, this.now, plan.halfKm, this.ctl.signal).catch(() => [])
    return withSharp(plan, sharp)
  }

  /** One answer a question, for the pair and the player alike; one that failed may be asked for again. */
  private once<T>(key: string, fn: (signal: AbortSignal) => Promise<T>): Promise<T | undefined> {
    const had = this.answers.get(key) as Promise<T | undefined> | undefined
    if (had) return had
    const p = ask(fn, this.ctl.signal)
    this.answers.set(key, p)
    const forget = () => this.answers.delete(key)
    p.then((r) => r === undefined && forget(), forget)
    return p
  }

  private asked(halfKm: number, px: number): Asked {
    const { place, deps } = this
    return {
      mask: (scene) => this.once(`mask ${scene.id}`, (s) => deps.mask(scene, place, halfKm, s)),
      look: (scene) => this.once(`look ${scene.id} ${isSharp(scene) ? px : ''}`, (s) => deps.look(scene, place, halfKm, s, px)),
    }
  }

  /** A slot's frame for the player or, `small`, for the results' pair: clearer, and no larger than it is shown. */
  shot(slot: Slot, { halfKm, ice }: LongPlan, small = false, doubt?: () => void): Promise<Shot | undefined> {
    const key = small ? `${slot.key} small` : slot.key
    const had = this.shots.get(key)
    if (had) return had
    const p = small
      ? choose(slot, ice, this.asked(halfKm, PAIR_PX), ice ? undefined : (m) => m.clear >= PAIR_CLEAR && m.blinded <= PAIR_BLINDED, Number(slot.key) < SHARP_FROM, doubt)
      : choose(slot, ice, this.asked(halfKm, SHARP_PX))
    this.shots.set(key, p)
    p.catch(() => this.shots.delete(key))
    return p
  }

  stop() {
    this.ctl.abort()
  }
}

/** Tests: a place's work with stand-in answers. */
export const pairRun = (place: LatLon, now: number, deps: LongDeps) => new LongRun(place, now, deps)

const KEEP = 2
const runs = new Map<string, LongRun>()

function runOf(place: LatLon, now: number | undefined, deps: Partial<LongDeps> | undefined): LongRun {
  if (deps) return new LongRun(place, now ?? Date.now(), { ...realDeps, ...deps })
  const key = `${place.lat.toFixed(4)},${place.lon.toFixed(4)}`
  const run = runs.get(key) ?? new LongRun(place, now ?? Date.now(), realDeps)
  runs.delete(key)
  runs.set(key, run)
  while (runs.size > KEEP) {
    const [oldest, gone] = runs.entries().next().value as [string, LongRun]
    runs.delete(oldest)
    gone.stop()
  }
  return run
}

/** Matched to each other and toned with one curve: the frames' pictures, as blob: URLs the caller owns. */
async function develop(shots: readonly Shot[], place: LatLon, deps: LongDeps, signal?: AbortSignal, px = SHARP_PX): Promise<Frame[]> {
  const looks = shots.map((s) => s.look)
  const usual = usualLook(looks)
  const tone = sharedTone(looks)
  const sigma = (s: Scene) => (isSharp(s) ? sharpenSigma(SHARP, (LONG_HALF_KM * 2000) / px) : sharpenSigma(COLLECTION, 30))
  const blobs = await Promise.all(shots.map((s) => deps.develop(s, matchLut(s.look, usual), tone, sigma(s.scene), signal)))
  throwIfAborted(signal)
  return shots.map((s, i) => ({ scene: s.scene, date: mosaicDate(s.scene.t, place.lon), clear: s.clear, src: URL.createObjectURL(blobs[i]) }))
}

/** Frames that a loop keeps even if one looks hazy: with fewer, a thin veil is better than a gap. */
const ROOM = 8

/**
 * The frames less the odd ones (lapseTone.ts oddness: what neither the years before nor the years after show): cloud the
 * mask missed, a blinded camera, and, while there are frames to spare, thin cloud and haze. Both are measured against what is usual at the
 * place: the Aral Sea's salt and a mountain's snow brighten a frame honestly. The worst goes first.
 */
export function withoutOddOnes<T extends { look: FrameLook }>(shots: readonly T[]): T[] {
  const usual = (xs: number[]) => [...xs].sort((a, b) => a - b)[xs.length >> 1] ?? 0
  const odd = oddness(shots.map((s) => s.look))
  const offMax = Math.max(0.3, usual(odd.map((o) => o.off)) * 2.5)
  const whiteMax = Math.max(0.06, usual(odd.map((o) => o.white)) * 3.5)
  const kept = shots.map((shot, i) => ({ shot, ...odd[i] })).filter((k) => k.off <= offMax)
  const hazy = kept.filter((k) => k.white > whiteMax).sort((a, b) => b.white - a.white)
  const gone = new Set(hazy.slice(0, Math.max(0, kept.length - ROOM)))
  const clear = kept.filter((k) => !gone.has(k)).map((k) => k.shot)
  return clear.length && veiled(clear[0].look, clear.slice(1).map((c) => c.look)) ? clear.slice(1) : clear
}

export interface LongOptions {
  now?: number
  signal?: AbortSignal
  onProgress?: (p: TimelapseProgress) => void
  /** Tests */
  deps?: Partial<LongDeps>
  /** Tests: the place's work, shared by several calls (pairRun) */
  run?: LongRun
}

/** A long time-lapse, and the square its frames show. */
export interface LongTimelapse extends Timelapse {
  halfKm: number
  /** Gives back the waiting screen's small pictures: call it once they are off the screen */
  release: () => void
}

/**
 * Build a place's long time-lapse. Resolves with its frames, oldest first, or with none when they would not make one
 * (longEnough); rejects when the archive can't be listed, and on abort.
 */
export async function buildLong(place: LatLon, opts: LongOptions): Promise<LongTimelapse> {
  const { signal, onProgress } = opts
  const run = opts.run ?? runOf(place, opts.now, opts.deps)
  onProgress?.({ phase: 'listing' })
  const plan = await run.plan()
  throwIfAborted(signal)
  const { slots, halfKm, season } = plan
  const previews: string[] = []
  const release = () => previews.splice(0).forEach((src) => URL.revokeObjectURL(src))
  const none = { frames: [], slots: slots.length, halfKm, release, ...(season && { season }) }
  if (!plan.worth || !longEnough(slots.map((s) => s.candidates[0].t))) return none

  // Every slot is on the waiting screen's strip from the start, each taking its picture as it lands.
  const strip = slots.map((s) => ({ scene: s.candidates[0], date: mosaicDate(s.candidates[0].t, place.lon), clear: 0, src: undefined as string | undefined }))
  const got: (Shot | undefined)[] = slots.map(() => undefined)
  let answered = 0
  // Set once the loop is settled: a frame that answers later is no news (it would bring the waiting screen back).
  let over = false
  // The newest and the oldest first: a loop that goes without its slowest frames still spans every year.
  const order = [...slots.keys()].sort((a, b) => Math.min(a, slots.length - 1 - a) - Math.min(b, slots.length - 1 - b))
  const tell = () => onProgress?.({ phase: 'loading', frames: strip.map((f) => ({ ...f })), loaded: answered })
  tell()
  try {
    await new Promise<void>((resolve, reject) => {
      const t0 = Date.now()
      let next = 0
      const enough = () => answered >= slots.length || (Date.now() - t0 >= WAIT_MS && answered >= slots.length * ENOUGH && longEnough(got.flatMap((s) => (s ? [s.scene.t] : []))))
      // Mostly cloud so far: give up, and the yearly version starts that much sooner.
      const hopeless = () => answered >= 8 && got.filter(Boolean).length < answered * 0.4
      const settle = () => {
        over = true
        clearTimeout(timer)
        signal?.removeEventListener('abort', stop)
        resolve()
      }
      const timer = setTimeout(() => enough() && settle(), WAIT_MS)
      const stop = () => {
        clearTimeout(timer)
        reject(signal!.reason)
      }
      signal?.addEventListener('abort', stop, { once: true })
      const more = () => {
        if (signal?.aborted || next >= slots.length) return
        const i = order[next++]
        run.shot(slots[i], plan).then((shot) => {
          if (over || signal?.aborted) return
          answered++
          got[i] = shot
          if (shot) {
            const src = URL.createObjectURL(shot.preview)
            previews.push(src)
            strip[i] = { scene: shot.scene, date: mosaicDate(shot.scene.t, place.lon), clear: shot.clear, src }
          }
          tell()
          if (enough() || hopeless()) settle()
          else more()
        }, reject)
      }
      for (let k = 0; k < Math.min(AT_ONCE, slots.length); k++) more()
    })
    throwIfAborted(signal)
    if (answered < slots.length * ENOUGH) return none
    const shots = withoutOddOnes(got.filter((s): s is Shot => !!s)).sort((a, b) => a.scene.t - b.scene.t)
    if (!longEnough(shots.map((s) => s.scene.t))) return none
    return { ...none, frames: await develop(shots, place, run.deps, signal) }
  } catch (err) {
    release()
    throw err
  }
}

/** The pair's two shots, chosen but not yet matched to each other. */
async function pairShots(run: LongRun, signal?: AbortSignal): Promise<[Shot, Shot] | undefined> {
  const plan = await run.early()
  throwIfAborted(signal)
  if (!plan.worth || !longEnough(plan.likely)) return undefined
  // The old photo does not wait for the Sentinel-2 scenes, which it never is.
  const old = plan.slots.filter((s) => Number(s.key) < SHARP_FROM)
  const first = async (slots: readonly Slot[]) => {
    for (const [i, slot] of slots.slice(0, 3).entries()) {
      // An old frame whose first scene is cloudy may well have none, and a slow one may prove hazy: the next years are
      // begun meanwhile. Only begun: which years are shown never depends on which answered first.
      const next = Number(slot.key) < SHARP_FROM && i < 2 ? slots[i + 1] : undefined
      const begin = () => next && !signal?.aborted && void run.shot(next, plan, true).catch(() => undefined)
      const late = setTimeout(begin, SLOW_MS)
      const shot = await run.shot(slot, plan, true, begin).finally(() => clearTimeout(late))
      throwIfAborted(signal)
      if (shot) return shot
    }
    return undefined
  }
  const oldest = async () => {
    const a = await first(old)
    if (!a || spread(a.look) >= PAIR_SPREAD) return a
    // Low in contrast: haze, or a place that is (open water). The picture after it, a few years on, tells which.
    const next = await first(old.filter((s) => s.candidates[0].t > a.scene.t + YEAR))
    return next && veiled(a.look, [next.look]) ? next : a
  }
  const [a, b] = await Promise.all([oldest(), run.plan().then((p) => first([...p.slots].reverse()))])
  return a && b && b.scene.t - a.scene.t >= MIN_LONG_YEARS * YEAR ? [a, b] : undefined
}

/**
 * Begin the pair's work while the search is still running, so it is there with the results: the scene lists, and with
 * `pictures` the two photos too. Nothing is shown, a failure is silent (thenAndNow asks again), and thenAndNow and the
 * player take over whatever it found.
 */
export async function pairAhead(place: LatLon, opts: Omit<LongOptions, 'onProgress'> & { pictures: boolean }): Promise<void> {
  const run = opts.run ?? runOf(place, opts.now, opts.deps)
  await (opts.pictures ? pairShots(run, opts.signal) : run.plan()).catch(() => undefined)
}

/**
 * The oldest and the newest clear look of a place, matched to each other: the results' then-and-now. Undefined when the
 * place has no long time-lapse, or no two pictures as good as this asks. What was fetched stays with the player, which
 * asks only for the newest one again, larger.
 */
export async function thenAndNow(place: LatLon, opts: Omit<LongOptions, 'onProgress'>): Promise<{ then: Frame; now: Frame } | undefined> {
  const { signal } = opts
  const run = opts.run ?? runOf(place, opts.now, opts.deps)
  const shots = await pairShots(run, signal)
  if (!shots) return undefined
  const [then, now] = await develop(shots, place, run.deps, signal, PAIR_PX)
  return { then, now }
}
