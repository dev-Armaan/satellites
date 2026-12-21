import { describe, expect, it } from 'vitest'
import { applyLut, lookAt, matchedSmalls, matchLut, oddness, usualLook } from './lapseTone'

const SIDE = 64
/** Ground with a dark left third, a middle and a bright right third, seen by a camera with its own gain and offset. */
function crop(gain = 1, offset = 0, touch?: (x: number, y: number) => number | undefined): Uint8ClampedArray {
  const px = new Uint8ClampedArray(SIDE * SIDE * 4)
  for (let y = 0; y < SIDE; y++) {
    for (let x = 0; x < SIDE; x++) {
      const v = touch?.(x, y) ?? (x < 21 ? 40 : x < 43 ? 100 : 170) + ((x * 7 + y * 13) % 9)
      const i = (y * SIDE + x) * 4
      for (let c = 0; c < 3; c++) px[i + c] = v * gain + offset - c * 4
      px[i + 3] = 255
    }
  }
  return px
}

describe('matching cameras', () => {
  it('brings two cameras’ pictures of the same ground together', () => {
    const looks = [lookAt(crop(), SIDE), lookAt(crop(0.8, 20), SIDE), lookAt(crop(), SIDE)]
    const raw = Math.abs(looks[0].small[0] - looks[1].small[0])
    const [a, b] = matchedSmalls(looks)
    expect(raw).toBeGreaterThan(8)
    expect(Math.max(...a.map((v, i) => Math.abs(v - b[i])))).toBeLessThan(4)
  })

  it('leaves a sea a sea at a place that has since dried out', () => {
    const water = lookAt(crop(1, 0, (x) => 40 + (x % 5)), SIDE)
    const salt = () => lookAt(crop(1, 0, (x) => 170 + (x % 5)), SIDE)
    const [then, now] = matchedSmalls([water, salt(), salt(), salt()])
    expect(then[0]).toBeLessThan(75)
    expect(now[0]).toBeGreaterThan(160)
  })

  it('never turns the tones back on themselves, and leaves no-data black', () => {
    const looks = [lookAt(crop(1.3, -20), SIDE), lookAt(crop(0.5, 40), SIDE)]
    for (const l of looks) for (const lut of matchLut(l, usualLook(looks))) for (let v = 1; v < 256; v++) expect(lut[v]).toBeGreaterThanOrEqual(lut[v - 1])
    const black = new Uint8ClampedArray([0, 0, 0, 255])
    applyLut(black, matchLut(looks[1], usualLook(looks)))
    expect([...black]).toEqual([0, 0, 0, 255])
  })

  it('counts what lies outside the scene', () => {
    expect(lookAt(crop(1, 0, (x) => (x < 32 ? 0 : undefined)).map((v, i) => (i % 4 < 3 && (i >> 2) % SIDE < 32 ? 0 : v)), SIDE).empty).toBeCloseTo(0.5, 2)
  })
})

describe('odd frames', () => {
  const clean = () => lookAt(crop(), SIDE)
  const cloudy = lookAt(crop(1, 0, (_, y) => (y < 14 ? 235 : undefined)), SIDE)

  it('sees the frame with cloud on it, and not its neighbours', () => {
    const odd = oddness([clean(), clean(), cloudy, clean(), clean()])
    expect(odd[2].white).toBeGreaterThan(0.1)
    expect(odd[2].off).toBeGreaterThan(0.1)
    for (const o of [odd[0], odd[1], odd[3], odd[4]]) expect(o.white).toBeLessThan(0.05)
  })

  it('does not call a change that stays cloud, up to the newest frame: a razed district, bare ground', () => {
    const built = () => lookAt(crop(1, 0, (x, y) => (y < 10 && x > 21 && x < 43 ? 160 : undefined)), SIDE)
    for (const n of [1, 2, 3]) {
      const loop = [...Array.from({ length: 6 - n }, clean), ...Array.from({ length: n }, built)]
      for (const o of oddness(loop)) expect(o.white).toBeLessThan(0.06)
    }
  })

  it('does not call a change on its way odd: a sea drying over the years', () => {
    const sea = [40, 60, 90, 120, 150, 170].map((v) => lookAt(crop(1, 0, (_, y) => (y > 40 ? v : undefined)), SIDE))
    for (const o of oddness(sea)) expect(o.off).toBeLessThan(0.06)
  })
})
