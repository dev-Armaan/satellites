import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { FrameLook } from './lapseTone'
import type { SquareMask } from './lapseWork'
import { readMask } from './lapseWork'
import { buildLong, longEnough, longPx, longSceneOf, longSearchUrls, pairAhead, PAIR_PX, pairRun, planLong, SHARP_PX, sharpSearchUrl, thenAndNow, withoutOddOnes, withSharp, type LongDeps } from './longLapse'
import type { Scene } from './timelapse'

const NOW = Date.UTC(2026, 11, 21)
const DUBAI = { lat: 25.1, lon: 55.165 }
const GAZA = { lat: 31.42, lon: 34.36 }

const scene = (date: string, cloud = 0, path = 160): Scene => {
  const y = Number(date.slice(0, 4))
  const sat = y < 2013 ? 5 : 8
  return { id: `L${sat}_${path}_${date}`, t: Date.parse(`${date}T07:00:00Z`), cloud, tile: `${path}/43`, orbit: path, platform: `Landsat ${sat}` }
}
const s2 = (date: string, cloud = 0, tile = '40RCN'): Scene => ({ id: `S2_${tile}_${date}`, t: Date.parse(`${date}T07:00:00Z`), cloud, tile, orbit: 20, platform: 'Sentinel-2B' })
const S2_YEARS = [2017, 2020, 2023, 2026]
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
    sharp: async () => [],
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
    expect(longPx(7.5)).toBe(500)
  })
})

describe('building', () => {
  it('asks two things a frame when the first scenes are clear, and gives every small picture back', async () => {
    const d = deps(everyYear('07-15'))
    const t = await buildLong(DUBAI, { now: NOW, deps: d })
    expect(t.frames).toHaveLength(15)
    expect(t.frames[0].date).toBe('1984-07-15')
    expect(t.halfKm).toBe(7.5)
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

  it('rejects when the archive cannot be listed, and stops on abort', async () => {
    await expect(buildLong(DUBAI, { now: NOW, deps: deps([], { list: async () => Promise.reject(new Error('down')) }) })).rejects.toThrow('down')
    const ctl = new AbortController()
    const p = buildLong(DUBAI, { now: NOW, signal: ctl.signal, deps: deps(everyYear('07-15'), { look: () => new Promise(() => undefined) }) })
    setTimeout(() => ctl.abort(), 5)
    await expect(p).rejects.toThrow()
  })
})

describe('the sharper years', () => {
  const sharp = async () => S2_YEARS.map((y) => s2(`${y}-07-10`))
  const satellites = (t: { frames: { scene: Scene }[] }) => t.frames.map((f) => f.scene.platform)

  it('asks for the season of every year from 2016 on in one search, and for nothing yet to come', () => {
    const plan = planLong(everyYear('07-15'), DUBAI, NOW)
    const f = JSON.parse(new URL(sharpSearchUrl(DUBAI, 320, S2_YEARS, NOW)).searchParams.get('filter')!) as { args: { op: string; args: { args: { args: [unknown, string] }[] }[] }[] }
    expect(f.args[0].op).toBe('s_intersects')
    expect(f.args[2].args).toHaveLength(4)
    expect(f.args[2].args[3].args[1].args[1]).toBe('2026-12-21T00:00:00Z')
    expect(withSharp(plan, [s2('2014-07-10'), s2('2017-01-10')])).toEqual(plan)
  })

  it('plays Sentinel-2 from 2017 and Landsat before, still two things a frame', async () => {
    const d = deps(everyYear('07-15'), { sharp })
    const t = await buildLong(DUBAI, { now: NOW, deps: d })
    expect(t.frames).toHaveLength(15)
    expect(satellites(t).slice(-5)).toEqual(['Landsat 8', ...S2_YEARS.map(() => 'Sentinel-2B')])
    expect(d.asked).toHaveLength(30)
  })

  it('takes a clearer day over one with a small cloud, and asks about two more days before the rest', async () => {
    const days = async () => ['07-10', '07-15', '07-20', '07-25', '07-30'].map((d, i) => s2(`2026-${d}`, i + 2))
    const asked: string[] = []
    const mask = async (s: Scene) => (asked.push(s.id), { ...CLEAR, clear: s.id.endsWith('2026-07-10') ? 0.96 : 1 })
    const t = await buildLong(DUBAI, { now: NOW, deps: deps(everyYear('07-15'), { sharp: days, mask }) })
    expect(t.frames[14].date).toBe('2026-07-15')
    expect(asked.filter((id) => id.startsWith('S2'))).toHaveLength(3)
  })

  it('falls back to Landsat where no Sentinel-2 photo is clear, or their search fails', async () => {
    const mask = async (s: Scene) => (s.id === 'S2_40RCN_2020-07-10' ? { ...CLEAR, clear: 0.3 } : CLEAR)
    const cloudy = await buildLong(DUBAI, { now: NOW, deps: deps(everyYear('07-15'), { sharp, mask }) })
    expect(satellites(cloudy).slice(-4)).toEqual(['Sentinel-2B', 'Landsat 8', 'Sentinel-2B', 'Sentinel-2B'])
    const down = await buildLong(DUBAI, { now: NOW, deps: deps(everyYear('07-15'), { sharp: () => Promise.reject(new Error('down')) }) })
    expect(down.frames).toHaveLength(15)
  })

  it('takes a cloudless day at once where bright roofs read as cloud, and never asks for one picture twice', async () => {
    const mask = async (s: Scene) => (s.id.startsWith('S2') ? { ...CLEAR, clear: 0.92 } : CLEAR)
    const asked: string[] = []
    const look: LongDeps['look'] = async (s) => (asked.push(s.id), { look: LOOK, raw: new Blob(), preview: new Blob() })
    await buildLong(DUBAI, { now: NOW, deps: deps(everyYear('07-15'), { sharp, mask, look }) })
    const hazy = async () => S2_YEARS.map((y) => s2(`${y}-07-10`, 5))
    await buildLong(DUBAI, { now: NOW, deps: deps(everyYear('07-15'), { sharp: hazy, mask, look }) })
    expect(asked).toHaveLength(30)
  })

  it('takes a Sentinel-2 photo that will do before a clearer Landsat one', async () => {
    const mask = async (s: Scene) => (s.id.startsWith('S2') ? { ...CLEAR, clear: 0.92 } : CLEAR)
    const t = await buildLong(DUBAI, { now: NOW, deps: deps(everyYear('07-15'), { sharp, mask }) })
    expect(satellites(t).slice(-4)).toEqual(S2_YEARS.map(() => 'Sentinel-2B'))
  })
})

describe('then and now', () => {
  it('is the oldest and the newest clear frame, and asks for nothing between', async () => {
    const d = deps(everyYear('07-15'))
    const pair = await thenAndNow(DUBAI, { now: NOW, deps: d })
    expect(pair?.then.date).toBe('1984-07-15')
    expect(pair?.now.date).toBe('2026-07-15')
    // Two things a photo, and the mask of the old one's other candidate.
    expect(d.asked).toHaveLength(5)
  })

  it('is found ahead of the results, and the player asks only for the newest one again, larger', async () => {
    const at = { lat: 25.2, lon: 55.2 }
    const sizes: string[] = []
    const d = deps(everyYear('07-15'), { sharp: async () => S2_YEARS.map((y) => s2(`${y}-07-15`)) })
    const look = d.look
    d.look = (s, p, h, signal, px) => (sizes.push(`${s.id} ${px}`), look(s, p, h, signal, px))
    const run = pairRun(at, NOW, d)
    await pairAhead(at, { pictures: true, run })
    expect(d.asked).toHaveLength(5)
    expect(sizes).toContain(`S2_40RCN_2026-07-15 ${PAIR_PX}`)
    expect((await thenAndNow(at, { run }))?.now.date).toBe('2026-07-15')
    expect(d.asked).toHaveLength(5)
    expect((await buildLong(at, { run })).frames).toHaveLength(15)
    expect(d.asked).toHaveLength(32)
    expect(sizes).toContain(`S2_40RCN_2026-07-15 ${SHARP_PX}`)
  })

  it('lists the scenes ahead, and asks for no photo, where the row is out of view', async () => {
    const d = deps(everyYear('07-15'))
    await pairAhead(DUBAI, { now: NOW, deps: d, pictures: false })
    expect(d.asked).toHaveLength(0)
  })

  it('does not hold the old photo back for the Sentinel-2 scenes', async () => {
    let answer: (s: Scene[]) => void = () => undefined
    const d = deps(everyYear('07-15'), { sharp: () => new Promise((r) => (answer = r)) })
    const pair = thenAndNow(DUBAI, { now: NOW, deps: d })
    await vi.waitFor(() => expect(d.asked).toContain('look L5_160_1984-07-15'))
    answer([])
    expect((await pair)?.now.date).toBe('2026-07-15')
  })

  it('goes on from a cloudy first scene without waiting for its picture', async () => {
    const d = deps(everyYear('07-15'), {
      mask: async (s) => (/1984/.test(s.id) ? { ...CLEAR, clear: 0.3 } : CLEAR),
      look: (s) => (/1984/.test(s.id) ? new Promise(() => undefined) : Promise.resolve({ look: LOOK, raw: new Blob(), preview: new Blob() })),
    })
    expect((await thenAndNow(DUBAI, { now: NOW, deps: d }))?.then.date).toBe('1985-07-15')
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
  const npy = (qa: number, sat: number, valid: number) => ({ shape: [3, 2, 2], data: Uint16Array.from([qa, 64, 64, 64, sat, 0, 0, 0, valid, 255, 255, 255]) }) as unknown as Parameters<typeof readMask>[0][number]
  it('reads cloud, footprint, and the visible bands’ saturation by the satellite’s own band numbers', () => {
    expect(readMask([npy(8, 0, 255)], 'LT05_x')).toEqual({ clear: 0.75, outside: 0, blinded: 0 })
    expect(readMask([npy(64, 0, 0)], 'LT05_x')).toEqual({ clear: 0.75, outside: 0.25, blinded: 0 })
    expect(readMask([npy(64, 0b0001, 255)], 'LT05_x').blinded).toBe(0.25)
    expect(readMask([npy(64, 0b0001, 255)], 'LC08_x').blinded).toBe(0) // the coastal band, which no picture uses
    // Sentinel-2: one class band, then the footprint.
    const scl = { shape: [2, 2, 2], data: Uint16Array.from([9, 4, 5, 4, 255, 255, 255, 0]) } as unknown as Parameters<typeof readMask>[0][number]
    expect(readMask([scl], 'S2B_x')).toEqual({ clear: 0.5, outside: 0.25, blinded: 0 })
    // The tile next to it holds what it does not.
    const next = { shape: [2, 2, 2], data: Uint16Array.from([4, 4, 4, 4, 0, 0, 0, 255]) } as unknown as Parameters<typeof readMask>[0][number]
    expect(readMask([scl, next], 'S2B_x')).toEqual({ clear: 0.75, outside: 0, blinded: 0 })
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
