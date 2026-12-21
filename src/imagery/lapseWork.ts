/**
 * The long time-lapse's jobs, run by its worker (lapse.worker.ts) or, without one, on the page (lapseClient.ts):
 *
 *   mask     a Landsat scene's classes over the square: how much shows the ground, how much is outside the scene, how
 *            much blinded the camera
 *   look     fetch a crop of the encoded render; keep its bytes, measure it, and make a small toned picture of it for
 *            the waiting screen's strip
 *   develop  a kept crop, its colours matched and the loop's one curve applied: the picture that is shown
 *
 * Apart from the photos' worker (pixels.worker.ts) on purpose: a loop's worth of toning must not hold up the gallery's
 * photos, their shared curves stay their own, and a search that never opens a time-lapse loads none of this.
 */
import { applyTone, Cell, measureTone, parseNpy, qaCell, sharpenSigma, type ToneParams } from '../../api/_lib/tone'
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
  | { kind: 'mask'; url: string }
  | { kind: 'look'; url: string }
  | { kind: 'develop'; raw: Blob; lut: Uint8ClampedArray[]; tone: ToneParams }

export interface JobResult {
  mask: SquareMask
  look: Look
  develop: Blob
}

const PREVIEW_PX = 96
const COLLECTION = 'landsat-c2-l2'

/** Read the mask request's answer: the class band, the saturation band, then the scene's footprint. */
export function readMask(npy: ReturnType<typeof parseNpy>, itemId: string): SquareMask {
  const [bands, h, w] = npy.shape
  const n = h * w
  if (npy.shape.length !== 3 || bands < 2 || npy.data.length < bands * n) throw new Error('bad mask shape')
  // qa_radsat's bits are band numbers: blue, green, red are 1–3 on Landsat 4–7 and 2–4 on 8 and 9.
  const visible = /^LC/.test(itemId) ? 0b1110 : 0b0111
  let covered = 0
  let outside = 0
  let blinded = 0
  for (let i = 0; i < n; i++) {
    const valid = bands < 3 || Number(npy.data[2 * n + i]) > 0
    const cell = valid ? qaCell(Number(npy.data[i])) : Cell.NoData
    if (cell === Cell.NoData) outside++
    else if (cell !== Cell.Clear) covered++
    if (Number(npy.data[n + i]) & visible) blinded++
  }
  return { clear: 1 - (covered + outside) / n, outside: outside / n, blinded: blinded / n }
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
    const body = await (await get(job.url, signal)).arrayBuffer()
    return readMask(parseNpy(body), new URL(job.url).searchParams.get('item') ?? '')
  }
  if (job.kind === 'look') {
    const raw = await (await get(job.url, signal)).blob()
    const px = await decodeImagePixels(raw)
    const small = await decodeImagePixels(raw, PREVIEW_PX)
    const box: [number, number, number, number] = [0, 0, 1, 1]
    applyTone(small.data, small.width, small.height, measureTone(small.data, small.width, small.height, box, box), 0)
    return { look: lookAt(px.data, px.width), raw, preview: await toJpeg(small.data, small.width, small.height) }
  }
  const px = await decodeImagePixels(job.raw)
  applyLut(px.data, job.lut)
  applyTone(px.data, px.width, px.height, job.tone, sharpenSigma(COLLECTION, 30), true)
  return toJpeg(px.data, px.width, px.height)
}
