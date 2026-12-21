/**
 * The long time-lapse's pixels (imagery/longLapse.ts): judging a Landsat crop, and giving forty years of cameras one
 * look. Pure functions over RGBA; the lapse's own worker runs them (lapse.worker.ts).
 *
 * Why it works the way it does (measured on real loops, 2026-12-21):
 *
 *  - Every other photo here is toned on its own, which is right for one picture. In a loop it made the ground flicker:
 *    each frame's curve followed its own clouds, snow and light. Here all the frames of a place share ONE curve.
 *  - Before that curve, the cameras have to agree. Landsat 4–7 and 8–9 see through different filters and over water
 *    their reflectances part (a dark sea off Dubai reads 55 of 255 in red in 1988 and 5 in 2014), so the picture
 *    jumped in 2013. Each colour of a frame is drawn towards the place's median frame at its dark end, middle and
 *    bright end (matchLut): the dark end nearly all the way, as water and shadow do not change, the rest most of the
 *    way, so a field that became a suburb still looks like one.
 *  - A frame is compared with the others at 32 × 32 (oddness): the ground is under the same pixel in every frame, so
 *    one that disagrees nearly everywhere is cloud the archive's mask missed, or a camera blinded by bright sand.
 */
import { measureTone, type ToneParams } from '../../api/_lib/tone'

/** Side of a frame's small copy, on which frames are compared. */
export const SMALL_PX = 32
/** Where each colour is matched: the dark end, the middle, the bright end (shares of the pixels). */
const AT = [0.02, 0.5, 0.98] as const
/** How far each of them is drawn towards the place's median frame. */
const PULL = [0.95, 0.85, 0.85] as const
/**
 * The most a value may move (of 255): no further than cameras part, which is far over dark water and little on bright
 * ground. A place that was another place then keeps its own look: without this the Aral Sea of 1984, all water, was
 * drawn to the colours of the salt flat it became, and read as pink haze.
 */
const reach = (from: number, usual: number) => Math.max(22, 75 - 0.5 * Math.max(from, usual))

/** What is kept of a frame to match and compare it: `at[c][k]`, colour c's value at AT[k], and the small copy (RGB). */
export interface FrameLook {
  at: number[][]
  small: number[]
  /** Share of pixels with nothing in them (outside the scene) */
  empty: number
}

const median = (xs: readonly number[]) => {
  const s = [...xs].sort((a, b) => a - b)
  return s.length ? (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 : 0
}
const clamp8 = (v: number) => Math.min(255, Math.max(0, v))

/** Measure an encoded crop (RGBA, square). */
export function lookAt(rgba: ArrayLike<number>, side: number): FrameLook {
  const hist = [0, 1, 2].map(() => new Uint32Array(256))
  const sum = new Float64Array(SMALL_PX * SMALL_PX * 3)
  const count = new Uint32Array(SMALL_PX * SMALL_PX)
  let n = 0
  for (let y = 0; y < side; y++) {
    const row = Math.floor((y * SMALL_PX) / side) * SMALL_PX
    for (let x = 0; x < side; x++) {
      const i = (y * side + x) * 4
      const r = rgba[i]
      const g = rgba[i + 1]
      const b = rgba[i + 2]
      if (r + g + b < 6) continue
      n++
      hist[0][r]++
      hist[1][g]++
      hist[2][b]++
      const cell = row + Math.floor((x * SMALL_PX) / side)
      count[cell]++
      sum[cell * 3] += r
      sum[cell * 3 + 1] += g
      sum[cell * 3 + 2] += b
    }
  }
  const at = hist.map((h) =>
    AT.map((share) => {
      let left = share * n
      for (let v = 0; v < 256; v++) if ((left -= h[v]) <= 0) return v
      return 255
    }),
  )
  const small = Array.from(sum, (v, i) => {
    const c = count[Math.floor(i / 3)]
    return c ? v / c : 0
  })
  return { at, small, empty: side ? 1 - n / (side * side) : 1 }
}

/** The place's usual look: the median over its frames, colour by colour. */
export const usualLook = (looks: readonly FrameLook[]): number[][] => [0, 1, 2].map((c) => AT.map((_, k) => median(looks.map((l) => l.at[c][k]))))

/** One 256-step table per colour that draws a frame towards `usual`: straight between the three points, never turning back. */
export function matchLut(look: FrameLook, usual: readonly (readonly number[])[]): Uint8ClampedArray[] {
  return look.at.map((from, c) => {
    const to = from.map((v, k) => {
      const most = reach(v, usual[c][k])
      return v + Math.min(most, Math.max(-most, (usual[c][k] - v) * PULL[k]))
    })
    // Colours squeezed into almost one value (a lake, a salt pan) say nothing about the slope: shift them, no more.
    const slope = (a: number, b: number) => (from[b] - from[a] < 4 ? 1 : Math.min(2.2, Math.max(0.45, (to[b] - to[a]) / (from[b] - from[a]))))
    const low = slope(0, 1)
    const high = slope(1, 2)
    const lut = new Uint8ClampedArray(256)
    for (let v = 0; v < 256; v++) lut[v] = clamp8(to[1] + (v - from[1]) * (v < from[1] ? low : high))
    return lut
  })
}

export function applyLut(rgba: Uint8ClampedArray | Uint8Array | number[], lut: readonly ArrayLike<number>[], stride: 3 | 4 = 4): void {
  for (let i = 0; i + 2 < rgba.length; i += stride) {
    if (rgba[i] + rgba[i + 1] + rgba[i + 2] < 6) continue
    rgba[i] = lut[0][rgba[i] | 0]
    rgba[i + 1] = lut[1][rgba[i + 1] | 0]
    rgba[i + 2] = lut[2][rgba[i + 2] | 0]
  }
}

/** The small copies once matched, one after another. */
export function matchedSmalls(looks: readonly FrameLook[]): number[][] {
  const usual = usualLook(looks)
  return looks.map((l) => {
    const s = [...l.small]
    applyLut(s, matchLut(l, usual), 3)
    return s
  })
}

/** The one curve of a loop: the house tone (api/_lib/tone.ts), measured over every frame's matched small copy at once. */
export function sharedTone(looks: readonly FrameLook[]): ToneParams {
  const rgba = new Uint8ClampedArray(looks.length * SMALL_PX * SMALL_PX * 4)
  matchedSmalls(looks).forEach((s, f) => {
    const off = f * SMALL_PX * SMALL_PX * 4
    for (let p = 0; p < SMALL_PX * SMALL_PX; p++) {
      rgba.set([s[p * 3], s[p * 3 + 1], s[p * 3 + 2], 255], off + p * 4)
    }
  })
  const h = looks.length * SMALL_PX
  return measureTone(rgba, SMALL_PX, h, [0, 0, SMALL_PX, h], [0, 0, SMALL_PX, h])
}

/** A cell is whiter than the frames around it when even its least brightened colour is this much brighter (of 255). */
const WHITER = 7
/** It differs from them when its furthest colour is this far from theirs (of 255). */
const APART = 26
/** How many frames either side of one say what the place looked like before and after it. */
const REACH = 3

/** How much of a frame, 0…1, stands out from what came before AND after: `white` in every colour's brightness, `off` in any colour. */
export interface Oddness {
  white: number
  off: number
}

/**
 * How odd each frame is. A cell counts only where it lies outside the span between the ground before it and the ground
 * after: cloud, haze and a blinded camera come and go, while real change stays, or passes through on its way. Compared
 * with its neighbours at large, a changed place was "odd": Gaza's 2025 and 2026, paler where the city had stood,
 * were dropped as haze, and so were the years the Aral Sea dried (2026-12-21). So the first and last frames, with
 * nothing on one side to say whether a change stayed, are never odd.
 */
export function oddness(looks: readonly FrameLook[]): Oddness[] {
  const smalls = matchedSmalls(looks)
  const cells = SMALL_PX * SMALL_PX
  return smalls.map((s, f) => {
    const before = smalls.slice(Math.max(0, f - REACH), f)
    const after = smalls.slice(f + 1, f + 1 + REACH)
    if (!before.length || !after.length) return { white: 0, off: 0 }
    let white = 0
    let off = 0
    for (let p = 0; p < cells; p++) {
      let least = Infinity
      let most = 0
      for (let c = 0; c < 3; c++) {
        const i = p * 3 + c
        const a = median(before.map((o) => o[i]))
        const b = median(after.map((o) => o[i]))
        const over = s[i] - Math.max(a, b)
        least = Math.min(least, over)
        most = Math.max(most, over, Math.min(a, b) - s[i])
      }
      if (least > WHITER) white++
      if (most > APART) off++
    }
    return { white: white / cells, off: off / cells }
  })
}

/** The spread of a frame's tones as they came, dark end to bright, averaged over the colours. */
export const spread = (look: FrameLook) => look.at.reduce((sum, at) => sum + at[2] - at[0], 0) / 3

/**
 * Is the oldest frame veiled by haze from edge to edge, held against the ones after it? Then its shadows are lifted in
 * every colour AND its contrast is gone, as London's of 1984 (a spread of 28 against 48); a place that has changed
 * does not do both. Read from the tones as they came, because the matching hides a veil. Only the oldest is asked:
 * without it the loop begins a few years later and hides nothing, which no one could say of the newest.
 */
export function veiled(oldest: FrameLook, after: readonly FrameLook[]): boolean {
  if (!after.length) return false
  const near = after.slice(0, REACH)
  const lifted = oldest.at.every((at, c) => at[0] > median(near.map((o) => o.at[c][0])) + 10)
  return lifted && spread(oldest) < 0.7 * median(near.map(spread))
}
