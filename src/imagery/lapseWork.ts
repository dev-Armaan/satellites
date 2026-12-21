/**
 * The long time-lapse's jobs, run by its worker (lapse.worker.ts) or, without one, on the page (lapseClient.ts):
 *
 *   mask     a scene's classes over the square: how much shows the ground, how much is outside the scene, how
 *            much blinded the camera
 *   look     fetch a crop of the encoded render; keep its bytes, measure it, and make a small toned picture of it for
 *            the waiting screen's strip
 *   develop  a kept crop, its colours matched and the loop's one curve applied: the picture that is shown
 *
 * Apart from the photos' worker (pixels.worker.ts) on purpose: a loop's worth of toning must not hold up the gallery's
 * photos, their shared curves stay their own, and a search that never opens a time-lapse loads none of this.
 */
import { applyTone, Cell, measureTone, parseNpy, qaCell, sclCell, type ToneParams } from '../../api/_lib/tone'
import { applyLut, lookAt, type FrameLook } from './lapseTone'
import { canvas2d, decodeImagePixels, encode } from './pixels'

export interface SquareMask {
  /** Share of the square showing the ground, 0…1 */
  clear: number
  /** Share outside the scene */
  outside: number
  /** Share where a visible band was at its limit (clouds, snow, bright sand) */
  blinded: number
}

export interface Look {
  look: FrameLook
  /** The crop as it came, for `develop` */
  raw: Blob
  /** A small picture of it, toned on its own */
  preview: Blob
}

export type Job =
  /** Several urls: the tiles of one pass, joined (sharpPasses.ts) */
  | { kind: 'mask'; urls: readonly string[] }
  | { kind: 'look'; urls: readonly string[] }
  | { kind: 'develop'; raw: Blob; lut: Uint8ClampedArray[]; tone: ToneParams; /** Sharpening radius, px (tone.ts sharpenSigma) */ sigma: number }

export interface JobResult {
  mask: SquareMask
  look: Look
  develop: Blob
}

const PREVIEW_PX = 96

/** Read the mask request's answer: the class band, Landsat's saturation band, then the scene's footprint. */
export function readMask(npys: readonly ReturnType<typeof parseNpy>[], itemId: string): SquareMask {
  const all = npys.map((npy) => readCells(npy, itemId))
  let covered = 0
  let outside = 0
  let blinded = 0
  const n = all[0].cells.length
  for (let i = 0; i < n; i++) {
    const cell = all.find((m) => m.cells[i] !== Cell.NoData)?.cells[i] ?? Cell.NoData
    if (cell === Cell.NoData) outside++
    else if (cell !== Cell.Clear) covered++
    if (all[0].blind[i]) blinded++
  }
  return { clear: 1 - (covered + outside) / n, outside: outside / n, blinded: blinded / n }
}

function readCells(npy: ReturnType<typeof parseNpy>, itemId: string): { cells: Uint8Array; blind: Uint8Array } {
  const [bands, h, w] = npy.shape
  const n = h * w
  const sharp = itemId.startsWith('S2')
  if (npy.shape.length !== 3 || bands < 2 || npy.data.length < bands * n) throw new Error('bad mask shape')
  // qa_radsat's bits are band numbers: blue, green, red are 1–3 on Landsat 4–7 and 2–4 on 8 and 9.
  const visible = /^LC/.test(itemId) ? 0b1110 : 0b0111
  const cells = new Uint8Array(n)
  const blind = new Uint8Array(n)
  for (let i = 0; i < n; i++) {
    const valid = sharp ? Number(npy.data[n + i]) > 0 : bands < 3 || Number(npy.data[2 * n + i]) > 0
    cells[i] = valid ? (sharp ? sclCell : qaCell)(Number(npy.data[i])) : Cell.NoData
    if (!sharp && Number(npy.data[n + i]) & visible) blind[i] = 1
  }
  return { cells, blind }
}

/** JPEG smears a tile's black outside within its own 16 px blocks, and the archive's resampling a few pixels past them. */
const BLOCK = 16
const RIM = 8
const isEmpty = (d: ArrayLike<number>, i: number) => d[i] + d[i + 1] + d[i + 2] < 6

/**
 * Fill what the first crop does not hold from the others: whole blocks from the first crop that has no
 * emptiness in or just around them, so the dark rim that leaves along a tile's edge never shows as a seam.
 */
export function joinCrops(crops: readonly Uint8ClampedArray[], side: number): Uint8ClampedArray {
  const [first, ...rest] = crops
  const out = first.slice()
  for (let by = 0; by < side; by += BLOCK) {
    for (let bx = 0; bx < side; bx += BLOCK) {
      const whole = (d: Uint8ClampedArray) => {
        for (let y = Math.max(0, by - RIM); y < Math.min(side, by + BLOCK + RIM); y++) {
          for (let x = Math.max(0, bx - RIM); x < Math.min(side, bx + BLOCK + RIM); x++) if (isEmpty(d, (y * side + x) * 4)) return false
        }
        return true
      }
      if (whole(first)) continue
      const from = rest.find(whole)
      for (let y = by; y < Math.min(side, by + BLOCK); y++) {
        for (let i = (y * side + bx) * 4; i < (y * side + Math.min(side, bx + BLOCK)) * 4; i += 4) {
          for (let c = i; c < i + 3; c++) out[c] = from ? from[c] : Math.max(first[c], ...rest.map((d) => d[c]))
        }
      }
    }
  }
  return out
}

async function get(url: string, signal?: AbortSignal): Promise<Response> {
  const res = await fetch(url, { signal })
  if (res.ok) return res
  await res.body?.cancel().catch(() => undefined)
  throw new Error(`HTTP ${res.status}`)
}

async function toJpeg(rgba: Uint8ClampedArray, w: number, h: number): Promise<Blob> {
  const c = canvas2d(w, h)
  if (!c) throw new Error('2D canvas unavailable')
  const img = c.ctx.createImageData(w, h)
  img.data.set(rgba)
  c.ctx.putImageData(img, 0, 0)
  return encode(c, 'image/jpeg')
}

export async function doJob(job: Job, signal?: AbortSignal): Promise<JobResult[Job['kind']]> {
  if (job.kind === 'mask') {
    const bodies = await Promise.all(job.urls.map(async (url) => (await get(url, signal)).arrayBuffer()))
    return readMask(bodies.map((b) => parseNpy(b)), new URL(job.urls[0]).searchParams.get('item') ?? '')
  }
  if (job.kind === 'look') {
    const parts = await Promise.all(job.urls.map(async (url) => (await get(url, signal)).blob()))
    const crops = await Promise.all(parts.map((b) => decodeImagePixels(b)))
    const { width, height } = crops[0]
    const data = crops.length > 1 ? joinCrops(crops.map((c) => c.data), width) : crops[0].data
    const raw = crops.length > 1 ? await toJpeg(data, width, height) : parts[0]
    const small = await decodeImagePixels(raw, PREVIEW_PX)
    const box: [number, number, number, number] = [0, 0, 1, 1]
    applyTone(small.data, small.width, small.height, measureTone(small.data, small.width, small.height, box, box), 0)
    return { look: lookAt(data, width), raw, preview: await toJpeg(small.data, small.width, small.height) }
  }
  const px = await decodeImagePixels(job.raw)
  applyLut(px.data, job.lut)
  applyTone(px.data, px.width, px.height, job.tone, job.sigma, true)
  return toJpeg(px.data, px.width, px.height)
}
