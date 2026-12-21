import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { FrameLook } from './lapseTone'
import type { SquareMask } from './lapseWork'
import { readMask } from './lapseWork'
import { buildLong, longEnough, longPx, longSceneOf, longSearchUrls, planLong, thenAndNow, withoutOddOnes, type LongDeps } from './longLapse'
import type { Scene } from './timelapse'

const NOW = Date.UTC(2026, 11, 21)
const DUBAI = { lat: 25.1, lon: 55.165 }
const LEEDS = { lat: 53.8, lon: -1.55 }
const GAZA = { lat: 31.42, lon: 34.36 }

const scene = (date: string, cloud = 0, path = 160): Scene => {
  const y = Number(date.slice(0, 4))
  const sat = y < 2013 ? 5 : 8
  return { id: `L${sat}_${path}_${date}`, t: Date.parse(`${date}T07:00:00Z`), cloud, tile: `${path}/43`, orbit: path, platform: `Landsat ${sat}` }
}
/** A clear scene on this day of every year from 1984. */
const everyYear = (md: string, cloud = 0) => Array.from({ length: 43 }, (_, i) => scene(`${1984 + i}-${md}`, cloud))

const LOOK: FrameLook = { at: [0, 1, 2].map(() => [40, 100, 170]), small: Array.from({ length: 32 * 32 * 3 }, (_, i) => 40 + (i % 97)), empty: 0 }
const CLEAR: SquareMask = { clear: 1, outside: 0, blinded: 0 }

let made: string[] = []
let given: string[] = []
beforeEach(() => {
  made = []
  given = []
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => (made.push(`blob:${made.length}`), made[made.length - 1]), revokeObjectURL: (u: string) => given.push(u) }))
})
afterEach(() => vi.unstubAllGlobals())

function deps(scenes: Scene[], over: Partial<LongDeps> = {}): LongDeps & { asked: string[] } {
  const asked: string[] = []
  return {
    asked,
    list: async () => scenes,
    mask: async (s) => (asked.push(`mask ${s.id}`), CLEAR),
    look: async (s) => (asked.push(`look ${s.id}`), { look: LOOK, raw: new Blob(), preview: new Blob() }),
    develop: async () => new Blob(),
    ...over,
  }
}

describe('the searches', () => {
  const filters = (urls: string[]) => urls.map((u) => JSON.parse(new URL(u).searchParams.get('filter')!) as { args: { op: string; args: unknown[] }[] })

  it('ask only for scenes that contain the square, and for no striped Landsat 7', () => {
    const urls = longSearchUrls(DUBAI, NOW)
    expect(urls).toHaveLength(3)
    for (const f of filters(urls)) expect(f.args[0].op).toBe('s_contains')
    const no7 = filters(urls).map((f) => f.args.some((a) => a.op === '<>' && a.args[1] === 'landsat-7'))
    expect(no7).toEqual([false, true, true])
    expect(new URL(urls[0]).searchParams.get('datetime')).toMatch(/\/2003-05-30/)
  })

  it('ask about the point where the square crosses the antimeridian', () => {
    expect(filters(longSearchUrls({ lat: -16.8, lon: 179.99 }, NOW))[0].args[0].op).toBe('s_intersects')
  })

  it('read a scene, and refuse one with no cloud figure', () => {
    const properties = { datetime: '1984-05-15T06:00:00Z', 'eo:cloud_cover': 0, platform: 'landsat-5', 'landsat:wrs_path': '160', 'landsat:wrs_row': '043' }
    expect(longSceneOf({ id: 'a', properties })).toMatchObject({ platform: 'Landsat 5', orbit: 160, cloud: 0 })
    expect(longSceneOf({ id: 'a', properties: { ...properties, 'eo:cloud_cover': -1 } })).toBeNull()
  })
})

describe('the plan', () => {
  it('is one season, a frame about every three years, from the 1980s to the latest season', () => {
    const plan = planLong([...everyYear('01-10'), ...everyYear('07-15')], DUBAI, NOW)
    expect(plan.slots.map((s) => s.key)).toEqual(['1984', '1987', '1990', '1993', '1996', '1999', '2002', '2005', '2008', '2011', '2014', '2017', '2020', '2023', '2026'])
    // Between seasons as clear, the one with the higher sun.
    for (const s of plan.slots) expect(new Date(s.candidates[0].t).getUTCMonth()).toBe(6)
  })

  it('takes the season with the clear frames over the one with the sun', () => {
    const plan = planLong([...everyYear('01-10', 1), ...everyYear('07-15', 38)], { lat: 13.7, lon: 100.5 }, NOW)
    expect(new Date(plan.slots[3].candidates[0].t).getUTCMonth()).toBe(0)
  })

  it('takes a neighbouring year when it is the clearer', () => {
    const scenes = everyYear('07-15').map((s) => (s.id.includes('1990') ? { ...s, cloud: 35 } : s))
    const slot = planLong(scenes, DUBAI, NOW).slots.find((s) => s.key === '1990')!
    expect([1989, 1991]).toContain(new Date(slot.candidates[0].t).getUTCFullYear())
  })

  it('keeps a war zone’s own season', () => {
    const plan = planLong([...everyYear('07-15'), ...everyYear('11-05')], GAZA, NOW)
    expect(plan.season).toBe('autumn')
    for (const s of plan.slots) for (const c of s.candidates) expect(new Date(c.t).getUTCMonth()).toBe(10)
  })

  it('needs both frames and years', () => {
    const y = (n: number) => Date.UTC(n, 6, 1)
    expect(longEnough([1984, 1990, 2000, 2010].map(y))).toBe(false)
    expect(longEnough([2010, 2013, 2016, 2020, 2023, 2026].map(y))).toBe(false)
    expect(longEnough([1990, 2000, 2010, 2020, 2026].map(y))).toBe(true)
  })

  it('cuts the square at whole Landsat pixels', () => {
    expect(longPx(11)).toBe(733)
    expect(longPx(7.5)).toBe(500)
  })
})

describe('building', () => {
  it('asks two things a frame when the first scenes are clear, and gives every small picture back', async () => {
    const d = deps(everyYear('07-15'))
    const t = await buildLong(DUBAI, { now: NOW, deps: d })
    expect(t.frames).toHaveLength(15)
    expect(t.frames[0].date).toBe('1984-07-15')
    expect(t.halfKm).toBe(11)
    expect(d.asked).toHaveLength(30)
    expect(given).toHaveLength(0)
    t.release()
    expect(given).toHaveLength(15)
    for (const f of t.frames) expect(given).not.toContain(f.src)
  })

  it('goes on to the next scene when the first is clouded over at the place', async () => {
    const bad = new Set(everyYear('07-15').map((s) => s.id))
    const d = deps([...everyYear('07-15'), ...everyYear('07-31', 5)], { mask: async (s) => (bad.has(s.id) ? { ...CLEAR, clear: 0.4 } : CLEAR) })
    const t = await buildLong(DUBAI, { now: NOW, deps: d })
    expect(t.frames).toHaveLength(15)
    for (const f of t.frames) expect(f.date).toMatch(/-07-31$/)
  })

  it('refuses a scene that ends inside the square', async () => {
    const t = await buildLong(DUBAI, { now: NOW, deps: deps(everyYear('07-15'), { mask: async () => ({ ...CLEAR, outside: 0.1 }) }) })
    expect(t.frames).toEqual([])
  })

  it('gives up early where it is nearly always cloudy', async () => {
    // The last periods never answer: it must not wait for them.
    const mask = (s: Scene) => (s.t > Date.UTC(1995, 0) && s.t < Date.UTC(2010, 0) ? new Promise<SquareMask>(() => undefined) : Promise.resolve({ ...CLEAR, clear: 0.2 }))
    const t = await buildLong(DUBAI, { now: NOW, deps: deps(everyYear('07-15', 4), { mask }) })
    expect(t.frames).toEqual([])
  })

  it('starts without its slowest frames, keeps both ends, and hears nothing of them after', async () => {
    vi.useFakeTimers()
    try {
      let late = () => {}
      const slow = new Promise<SquareMask>((r) => (late = () => r(CLEAR)))
      let told = 0
      const p = buildLong(DUBAI, { now: NOW, onProgress: () => told++, deps: deps(everyYear('07-15'), { mask: async (s) => (/2005/.test(s.id) ? slow : CLEAR) }) })
      await vi.advanceTimersByTimeAsync(9_100)
      const t = await p
      expect(t.frames).toHaveLength(14)
      expect([t.frames[0].date, t.frames[13].date]).toEqual(['1984-07-15', '2026-07-15'])
      const before = told
      late()
      await vi.advanceTimersByTimeAsync(100)
      expect(told).toBe(before)
    } finally {
      vi.useRealTimers()
    }
  })

  it('asks for no picture where every period is under some cloud', async () => {
    const d = deps(everyYear('07-15', 9))
    expect((await buildLong({ lat: 1.35, lon: 103.82 }, { now: NOW, deps: d })).frames).toEqual([])
    expect(d.asked).toEqual([])
  })

  it('tries the smaller square where few scenes cover the wide one', async () => {
    const asked: number[] = []
    const t = await buildLong(LEEDS, { now: NOW, deps: deps([], { list: async (_p, _n, halfKm) => (asked.push(halfKm), halfKm === 11 ? everyYear('07-15').slice(-8) : everyYear('07-15')) }) })
    expect(asked).toEqual([11, 7.5])
    expect(t.halfKm).toBe(7.5)
    expect(t.frames).toHaveLength(15)
  })

  it('rejects when the archive cannot be listed, and stops on abort', async () => {
    await expect(buildLong(DUBAI, { now: NOW, deps: deps([], { list: async () => Promise.reject(new Error('down')) }) })).rejects.toThrow('down')
    const ctl = new AbortController()
    const p = buildLong(DUBAI, { now: NOW, signal: ctl.signal, deps: deps(everyYear('07-15'), { look: () => new Promise(() => undefined) }) })
    setTimeout(() => ctl.abort(), 5)
    await expect(p).rejects.toThrow()
  })
})

describe('then and now', () => {
  it('is the oldest and the newest clear frame, and asks for nothing between', async () => {
    const d = deps(everyYear('07-15'))
    const pair = await thenAndNow(DUBAI, { now: NOW, deps: d })
    expect(pair?.then.date).toBe('1984-07-15')
    expect(pair?.now.date).toBe('2026-07-15')
    expect(d.asked).toHaveLength(4)
  })

  const tones = (dark: number, mid: number, bright: number): FrameLook => ({ ...LOOK, at: [0, 1, 2].map(() => [dark, mid, bright]) })
  const withOldest = (then: FrameLook, next: FrameLook) =>
    deps(everyYear('07-15'), { look: async (s) => ({ look: /1984/.test(s.id) ? then : /198[5-8]/.test(s.id) ? next : LOOK, raw: new Blob(), preview: new Blob() }) })

  it('passes over a hazy oldest picture, and keeps one of open water', async () => {
    const london = withOldest(tones(72, 85, 100), LOOK)
    expect((await thenAndNow(DUBAI, { now: NOW, deps: london }))?.then.date).toBe('1987-07-15')
    expect((await buildLong(DUBAI, { now: NOW, deps: london })).frames[0].date).toBe('1987-07-15')
    const sea = withOldest(tones(30, 40, 52), LOOK)
    expect((await thenAndNow(DUBAI, { now: NOW, deps: sea }))?.then.date).toBe('1984-07-15')
  })

  it('is nothing where the old pictures are blinded or the years too few', async () => {
    expect(await thenAndNow(DUBAI, { now: NOW, deps: deps(everyYear('07-15'), { mask: async () => ({ ...CLEAR, blinded: 0.2 }) }) })).toBeUndefined()
    expect(await thenAndNow(DUBAI, { now: NOW, deps: deps(everyYear('07-15').slice(-10)) })).toBeUndefined()
  })
})

describe('the mask', () => {
  const npy = (qa: number, sat: number, valid: number) => ({ shape: [3, 2, 2], data: Uint16Array.from([qa, 64, 64, 64, sat, 0, 0, 0, valid, 255, 255, 255]) }) as unknown as Parameters<typeof readMask>[0]
  it('reads cloud, footprint, and the visible bands’ saturation by the satellite’s own band numbers', () => {
    expect(readMask(npy(8, 0, 255), 'LT05_x')).toEqual({ clear: 0.75, outside: 0, blinded: 0 })
    expect(readMask(npy(64, 0, 0), 'LT05_x')).toEqual({ clear: 0.75, outside: 0.25, blinded: 0 })
    expect(readMask(npy(64, 0b0001, 255), 'LT05_x').blinded).toBe(0.25)
    expect(readMask(npy(64, 0b0001, 255), 'LC08_x').blinded).toBe(0) // the coastal band, which no picture uses
  })
})

describe('odd ones out', () => {
  const veiled = { ...LOOK, small: LOOK.small.map((v, i) => (i < 600 ? v + 60 : v)) }
  it('drops the veiled frame only while there are frames to spare', () => {
    const many = Array.from({ length: 12 }, (_, i) => ({ i, look: i === 5 ? veiled : LOOK }))
    expect(withoutOddOnes(many).map((s) => s.i)).not.toContain(5)
    expect(withoutOddOnes(many.slice(2, 9))).toHaveLength(7)
  })
})
