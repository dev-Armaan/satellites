/**
 * NISAR's radar images of a place (NASA / ISRO, L-band; api/_lib/radar.ts says what the pictures are and how they are
 * toned). Two public services, neither of them asked for a login:
 *
 *  1. NASA's catalogue (CMR) lists the GCOV granules whose outline holds the place: one request, ~5 kB. It gives what
 *     the picture cannot: which second the satellite passed, and in how many polarisations it looked.
 *  2. NASA GIBS draws them as one picture a UTC day. A granule's outline is wider than its image (Cairo, 25 December
 *     2026: listed, and nothing there), so each day is looked at first: one pre-cut tile, never a WMS render
 *     (./gibsTiles.ts says why).
 *
 * The picture is a DAY's, not a pass's. Where two passes crossed the place on one day, nothing says which of them it
 * shows, so neither is claimed. Images are published one to five days after the pass.
 */
import type { Capture, LatLon } from '@/types'
import { NISAR_COLLECTION, NISAR_GSD_M, NISAR_LAYER, nisarCropUrlAt, nisarItemId, type NisarChannels } from '../../api/_lib/radar'
import { sanitizeCrop, worldviewUrl, type CropOpts } from './endpoints'
import { gibsProbeTileUrl, NISAR_TILES } from './gibsTiles'
import { probeImage } from './image'
import { fetchJson, isAbortError, throwIfAborted } from './net'

export { NISAR_COLLECTION, isNisarUrl } from '../../api/_lib/radar'

const CMR_GRANULES = 'https://cmr.earthdata.nasa.gov/search/granules.json'
const NISAR_NORAD = 65053
/** Granules closer than this are one pass: a pass is cut into frames of ~35 s, and a frame may be listed twice. */
const SAME_PASS_MS = 15 * 60_000
/** The probe reads the square the picture shows (±10 km), at 1.25 km a pixel or finer. */
const PROBE_HALF_KM = 10
const PROBE_PIXEL_KM = 1.25
/** A picture more than half empty is dropped: the swath's edge runs between it and the place. */
const MAX_NO_DATA = 0.5

interface CmrAnswer {
  feed?: { entry?: { title?: string; time_start?: string }[] }
}

/**
 * How many channels a granule's picture holds, from the polarisation code in its name ("…_A_015_4005_DHDH_A_2026…":
 * the main band's two letters, then the second band's; NA where a band was off). Undefined for a mode never seen.
 */
export function nisarChannels(title: string): NisarChannels | undefined {
  const m = /_[AD]_\d+_\d{4}_([A-Z]{2})([A-Z]{2})_[A-Z]_\d{8}T\d{6}/.exec(title)
  if (!m) return undefined
  const mode = m[1] === 'NA' ? m[2] : m[1]
  if (mode === 'DH' || mode === 'DV' || mode === 'QP') return 'dual'
  return mode === 'SH' || mode === 'SV' ? 'single' : undefined
}

/** The passes a catalogue answer holds, newest first: one per overflight, and none for a UTC day that had two. */
export function nisarPasses(answer: CmrAnswer): { at: number; channels: NisarChannels }[] {
  const seen: { at: number; channels: NisarChannels }[] = []
  const granules = (answer.feed?.entry ?? [])
    .map((e) => ({ at: Date.parse(e.time_start ?? ''), channels: nisarChannels(e.title ?? '') }))
    .filter((g) => Number.isFinite(g.at))
    .sort((a, b) => b.at - a.at)
  const days = new Map<string, number>()
  let last = Infinity
  for (const { at, channels } of granules) {
    const samePass = last - at < SAME_PASS_MS
    last = at
    if (samePass) continue
    // Counted before its mode is known: an unreadable pass is still a second pass in that day's picture.
    days.set(dayOf(at), (days.get(dayOf(at)) ?? 0) + 1)
    if (channels) seen.push({ at, channels })
  }
  return seen.filter((p) => days.get(dayOf(p.at)) === 1)
}

const dayOf = (ms: number) => new Date(ms).toISOString().slice(0, 10)

/** A square NISAR crop centred on `place`, or undefined for an item id that is not one. */
export function nisarCropUrl(itemId: string, place: LatLon, opts: CropOpts): string | undefined {
  const { halfSizeKm, px } = sanitizeCrop(opts)
  return nisarCropUrlAt(itemId, place.lat, place.lon, halfSizeKm, px) ?? undefined
}

/**
 * NISAR's images of `place` in [start, end], newest first. Like searchRadar it is a search of its own that the report
 * never waits for. Abortable; rejects when the catalogue cannot be reached.
 */
export async function searchNisar(place: LatLon, start: number, end: number, signal?: AbortSignal): Promise<Capture[]> {
  throwIfAborted(signal)
  if (!(end > start) || !Number.isFinite(place.lat) || !Number.isFinite(place.lon)) return []
  const iso = (ms: number) => `${new Date(ms).toISOString().slice(0, 19)}Z`
  const url =
    `${CMR_GRANULES}?short_name=NISAR_L2_GCOV_V1&point=${place.lon.toFixed(4)},${place.lat.toFixed(4)}` +
    `&temporal=${iso(start)},${iso(end)}&sort_key=-start_date&page_size=50`
  const passes = nisarPasses(await fetchJson<CmrAnswer>(url, { signal, retryTimeouts: false, label: 'NISAR catalogue' }))
  const checked = await Promise.all(passes.map(async (p) => ((await hasPicture(place, dayOf(p.at), signal)) ? [toCapture(place, p)] : [])))
  throwIfAborted(signal)
  return checked.flat()
}

async function hasPicture(place: LatLon, day: string, signal?: AbortSignal): Promise<boolean> {
  const tile = gibsProbeTileUrl(NISAR_LAYER, day, place, PROBE_HALF_KM, PROBE_PIXEL_KM, NISAR_TILES)
  if (!tile) return false
  try {
    return (await probeImage(tile, signal)).noDataFraction <= MAX_NO_DATA
  } catch (err) {
    if (isAbortError(err) && signal?.aborted) throw err
    return false // no tile that day, or none that answered: never a picture we have not seen
  }
}

function toCapture(place: LatLon, { at, channels }: { at: number; channels: NisarChannels }): Capture {
  const itemId = nisarItemId(at, channels)
  return {
    id: itemId,
    provider: 'gibs',
    collection: NISAR_COLLECTION,
    itemId,
    platform: 'nisar',
    norad: NISAR_NORAD,
    datetime: at,
    gsdM: NISAR_GSD_M,
    cropUrl: (opts: CropOpts) => nisarCropUrl(itemId, place, opts) ?? '',
    sourceUrl: worldviewUrl(NISAR_LAYER, dayOf(at), place, 60),
  }
}
