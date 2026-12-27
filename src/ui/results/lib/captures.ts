/**
 * Capture helpers: which image belongs to a pass, how big a crop to ask for, and how to label it
 * honestly (a 375 m daily mosaic is not a 10 m photograph; a radar image is not a photograph at all).
 *
 * The labels' words and units come from the 'results' namespace (product, pixel), read at call time: a component
 * that shows them subscribes to the language. Instrument and archive names are proper names, the same in every
 * language.
 */
import enResults from '@/i18n/en/results'
import { msgs } from '@/i18n/runtime'
import { SPELLED } from '@/imagery/placeKey'
import type { Capture, CaptureCollection, Pass, Report } from '@/types'

/** The capture attached to a pass, if any. */
export function captureFor(report: Pick<Report, 'captures'>, pass: Pick<Pass, 'captureId'>): Capture | undefined {
  if (!pass.captureId) return undefined
  return report.captures.find((c) => c.id === pass.captureId)
}

export const isDailyMosaic = (c: Pick<Capture, 'provider' | 'collection'>) =>
  c.provider === 'gibs' && /^gibs-(viirs|modis)-/.test(c.collection)

/** A radar image, Sentinel-1's or NISAR's (backscatter, not light: day or night, through cloud). */
export const isRadar = (c: Pick<Capture, 'collection'>) => c.collection === 'sentinel-1-rtc' || c.collection === 'nisar-gcov'

/** "Detailed" = per-scene archive photos (Sentinel-2, Landsat), as opposed to weather mosaics and radar images. */
/** A geostationary imager's full-disc frame (GOES, Himawari, Meteosat): 2–5 km, the newest one of each watcher. */
export const isGeoFrame = (c: Pick<Capture, 'collection'>) => /^(gibs-(goes-east|goes-west|himawari)|eumetsat-meteosat-)/.test(c.collection)

export const isDetailed = (c: Pick<Capture, 'provider' | 'collection'>) => !isDailyMosaic(c) && c.provider !== 'gibs' && c.provider !== 'eumetsat' && !isRadar(c)

export interface CropSpec {
  halfSizeKm: number
  px: number
}

/** Rendered size of a weather mosaic's crop (square). 1024 lines → the reveal counts LINE 0000 → 1024. */
export const CROP_PX = 1024
/**
 * Rendered size of a Sentinel-2 / Landsat photo: 1000 px, i.e. exactly the scene's own pixels for Sentinel-2
 * (10 km of 10 m, copied as they are on its grid) and exactly 2× for Landsat (15 km of 30 m: 500 native pixels,
 * Lanczos on the same grid, no warp). See api/_lib/toneRender.ts nativeBox.
 */
export const DETAILED_PX = 1000

/**
 * Crop size per collection, chosen so the picture reads at its native scale:
 *  - Sentinel-2 (10 m): 10 km square = 1000 native pixels at 1000 px
 *  - Landsat (30 m): 15 km square (500 native pixels, an exact 2× on their own grid, still crisp)
 *  - radar (20 m): 20 km square, 1000 px of Sentinel-1's own resolution (imagery/radar.ts, imagery/nisar.ts)
 *  - VIIRS / MODIS daily mosaics: 240 km square, enough to see the weather system over the place
 *  - geostationary frames: 800 km square
 * `px` defaults to the collection's own size (DETAILED_PX for Sentinel-2 / Landsat, CROP_PX otherwise).
 */
export function cropSpec(collection: CaptureCollection, px?: number): CropSpec {
  switch (collection) {
    case 'sentinel-2-l2a':
      return { halfSizeKm: 5, px: px ?? DETAILED_PX }
    case 'landsat-c2-l2':
      return { halfSizeKm: 7.5, px: px ?? DETAILED_PX }
    case 'sentinel-1-rtc':
    case 'nisar-gcov':
      return { halfSizeKm: 10, px: px ?? DETAILED_PX }
    case 'gibs-goes-east':
    case 'gibs-goes-west':
    case 'gibs-himawari':
    case 'eumetsat-meteosat-0deg':
    case 'eumetsat-meteosat-iodc':
      return { halfSizeKm: 400, px: px ?? CROP_PX }
    default:
      return { halfSizeKm: 120, px: px ?? CROP_PX }
  }
}

const PC_BBOX = /^https:\/\/planetarycomputer\.microsoft\.com\/api\/data\/v1\/item\/bbox\/[^?]+\.png\?/

/**
 * URL to display. Planetary Computer renders the same crop as JPEG at ~1/7 of the PNG size
 * (1024 px: 380 KB vs 2.6 MB, and faster), which matters on phones. Other providers unchanged.
 */
export function displayUrl(capture: Pick<Capture, 'cropUrl'>, spec: CropSpec): string {
  const url = capture.cropUrl(spec)
  return PC_BBOX.test(url) ? url.replace(/\.png\?/, '.jpg?') : url
}

/** URL for "Download image": the lossless render where the provider offers one. */
export function downloadUrl(capture: Pick<Capture, 'cropUrl'>, spec: CropSpec): string {
  return capture.cropUrl(spec)
}

/** Instrument names for captions. */
export function sensorName(c: Pick<Capture, 'collection' | 'platform'>): string {
  switch (c.collection) {
    case 'sentinel-2-l2a':
      return 'MSI'
    case 'landsat-c2-l2':
      return c.platform === 'landsat-9' ? 'OLI-2' : 'OLI'
    case 'gibs-viirs-noaa20':
    case 'gibs-viirs-noaa21':
    case 'gibs-viirs-snpp':
      return 'VIIRS'
    case 'gibs-modis-terra':
    case 'gibs-modis-aqua':
      return 'MODIS'
    case 'gibs-goes-east':
    case 'gibs-goes-west':
      return 'ABI'
    case 'gibs-himawari':
      return 'AHI'
    case 'eumetsat-meteosat-0deg':
      return 'FCI'
    case 'eumetsat-meteosat-iodc':
      return 'SEVIRI'
    case 'sentinel-1-rtc':
      return 'C-SAR'
    case 'nisar-gcov':
      return 'L-SAR'
  }
}

/** Product line for captions: "Sentinel-2 L2A · 10 m" / "Daily mosaic · 375 m" / "Sentinel-1 radar · 20 m" / "Full disc · 2 km". */
export function productLabel(c: Pick<Capture, 'collection' | 'provider' | 'gsdM' | 'band'>): string {
  const m = msgs(enResults).product
  const metres = Math.round(c.gsdM)
  if (isDailyMosaic(c)) return m.mosaic(metres)
  // The pixel the map service draws the disc on, in km; an infrared frame says so (cloud tops, not the ground).
  if (isGeoFrame(c)) return (c.band === 'infrared' ? m.infrared : m.fullDisc)(Math.round(c.gsdM / 1000))
  switch (c.collection) {
    case 'sentinel-2-l2a':
      return m.sentinel2(metres)
    case 'landsat-c2-l2':
      return m.landsat(metres)
    case 'sentinel-1-rtc':
      return m.sentinel1(metres)
    case 'nisar-gcov':
      return m.nisar(metres)
    default:
      return m.other(metres)
  }
}

/** A capture's pixel as a label: "10 m", "375 m", "2 km" (a geostationary frame's grid). */
export function pixelLabel(c: Pick<Capture, 'gsdM'>): string {
  const m = msgs(enResults).pixel
  return c.gsdM >= 1000 ? m.km(Math.round(c.gsdM / 1000)) : m.m(Math.round(c.gsdM))
}

/** Archive name for the "View source" link. */
export function archiveName(c: Pick<Capture, 'provider'>): string {
  switch (c.provider) {
    case 'planetary-computer':
      return 'Planetary Computer'
    case 'earth-search':
      return 'Earth Search'
    case 'gibs':
      return 'NASA Worldview'
    case 'eumetsat':
      return 'EUMETSAT'
  }
}

/** A "nice" scale-bar length (km) about a fifth of the crop width. */
export function scaleBarKm(widthKm: number): number {
  const target = widthKm / 5
  const steps = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500]
  let best = steps[0]
  for (const s of steps) if (s <= target) best = s
  return best
}

/**
 * Filename-safe slug: ASCII letters and digits only (a file name must survive every system). A name written only in
 * another script (Japanese, Arabic, Ukrainian) gives an empty slug: a caller joining slugs should skip empty ones.
 */
export function slug(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    // letters with no decomposition (Łódź → lodz, Kırıkkale → kirikkale), as the place search spells them
    .replace(/[łøæœßđðþıħ]/g, (c) => SPELLED[c])
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
    .replace(/-+$/, '')
}
