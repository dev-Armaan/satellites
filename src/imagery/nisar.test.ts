import { afterEach, describe, expect, it, vi } from 'vitest'

const image = vi.hoisted(() => ({ probeImage: vi.fn() }))
vi.mock('./image', () => image)

import { isRadarUrl } from './radar'
import { nisarChannels, nisarPasses, searchNisar } from './nisar'
import { RADAR_INK, toneNisar } from '../../api/_lib/radar'

const WATERLOO = { lat: 43.4643, lon: -80.5204 }
// Titles as NASA's catalogue gave them for Waterloo, 2026-12-27.
const D66 = { title: 'NISAR_L2_PR_GCOV_038_127_D_066_4005_DHDH_A_20261220T002436_20261220T002511_P05036_N_F_J_001', time_start: '2026-12-20T00:24:36.000Z' }
const D67 = { title: 'NISAR_L2_PR_GCOV_038_127_D_067_4005_DHDH_A_20261220T002510_20261220T002545_P05036_N_F_J_001', time_start: '2026-12-20T00:25:10.000Z' }
const A24 = { title: 'NISAR_L2_PR_GCOV_038_162_A_024_4005_DHDH_A_20261222T101627_20261222T101702_P05036_N_F_J_001', time_start: '2026-12-22T10:16:27.000Z' }
const answer = (...entry: { title: string; time_start: string }[]) => ({ feed: { entry } })
const mode = (code: string) => D66.title.replace('DHDH', code)

describe('NISAR: what the catalogue says', () => {
  it('reads how many channels a picture holds from the polarisation code', () => {
    expect(nisarChannels(D66.title)).toBe('dual')
    expect(nisarChannels(mode('DVNA'))).toBe('dual')
    expect(nisarChannels(mode('QPDH'))).toBe('dual')
    expect(nisarChannels(mode('SHNA'))).toBe('single')
    expect(nisarChannels(mode('NASV'))).toBe('single')
    expect(nisarChannels(mode('CLNA'))).toBeUndefined()
    expect(nisarChannels('something else')).toBeUndefined()
  })

  it('takes a pass once, however many of its frames hold the place', () => {
    expect(nisarPasses(answer(A24, D67, D66)).map((p) => new Date(p.at).toISOString())).toEqual(['2026-12-22T10:16:27.000Z', '2026-12-20T00:25:10.000Z'])
    expect(nisarPasses({})).toEqual([])
  })

  it('claims neither of two passes on one UTC day: the picture of the day does not say which it is', () => {
    const evening = { title: D66.title, time_start: '2026-12-22T22:40:00.000Z' }
    expect(nisarPasses(answer(evening, A24, D66)).map((p) => p.at)).toEqual([Date.parse(D66.time_start)])
    // Nor when the other one's mode is unknown.
    expect(nisarPasses(answer({ ...evening, title: mode('CLNA') }, A24))).toEqual([])
  })
})

describe('searchNisar', () => {
  afterEach(() => vi.unstubAllGlobals())
  const serve = (body: unknown, status = 200) => {
    const f = vi.fn(async (_url: string) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }))
    vi.stubGlobal('fetch', f)
    return f
  }

  it('asks the catalogue once, looks at one tile a day, and keeps the days with a picture', async () => {
    const f = serve(answer(A24, D67, D66))
    // 22 December: listed, but the swath's edge runs past the place.
    image.probeImage.mockReset().mockImplementation(async (url: string) => ({ noDataFraction: url.includes('2026-12-22') ? 0.8 : 0 }))
    const caps = await searchNisar(WATERLOO, Date.UTC(2026, 11, 20), Date.UTC(2026, 11, 27))
    expect(f).toHaveBeenCalledTimes(1)
    expect(String(f.mock.calls[0][0])).toContain('point=-80.5204,43.4643&temporal=2026-12-20T00:00:00Z,2026-12-27T00:00:00Z')
    expect(image.probeImage).toHaveBeenCalledTimes(2)
    expect(image.probeImage.mock.calls[0][0]).toMatch(/\/wmts\/epsg3857\/best\/NISAR_[^/]+\/default\/2026-12-22\/GoogleMapsCompatible_Level13\/\d+\/\d+\/\d+\.png#win=/)
    expect(caps).toHaveLength(1)
    expect(caps[0]).toMatchObject({ norad: 65053, collection: 'nisar-gcov', gsdM: 20, datetime: Date.parse(D67.time_start) })
    expect(caps[0].itemId).toBe('NISAR_L2_Geocoded_Polarimetric_Covariance@2026-12-20T00:25:10Z@dual')
    const url = caps[0].cropUrl({ halfSizeKm: 10, px: 1000 })
    expect(url).toMatch(/LAYERS=NISAR_L2_Geocoded_Polarimetric_Covariance&.*WIDTH=1000&HEIGHT=1000&TIME=2026-12-20#dual$/)
    expect(isRadarUrl(url)).toBe(true)
  })

  it('a day whose tile does not answer has no picture; a catalogue that does not answer rejects', async () => {
    serve(answer(D66))
    image.probeImage.mockReset().mockRejectedValue(new Error('404'))
    expect(await searchNisar(WATERLOO, 0, Date.UTC(2026, 11, 27))).toEqual([])
    serve({}, 400)
    await expect(searchNisar(WATERLOO, 0, 1)).rejects.toThrow()
  })
})

describe('toneNisar', () => {
  const px = (...p: [number, number, number][]) => new Uint8ClampedArray(p.flatMap(([r, g, b]) => [r, g, b, 255]))
  const at = (a: Uint8ClampedArray, i: number) => [...a.slice(i * 4, i * 4 + 3)]

  it('reads red in two polarisations, the brightness in one', () => {
    // The same red, different green: one shade in 'dual', two in 'single'.
    const img: [number, number, number][] = [[20, 10, 10], [120, 30, 20], [120, 200, 20], [220, 90, 60]]
    const dual = px(...img)
    toneNisar(dual, 4, 1, 'dual')
    expect(at(dual, 1)).toEqual(at(dual, 2))
    const single = px(...img)
    toneNisar(single, 4, 1, 'single')
    expect(at(single, 1)[0]).toBeLessThan(at(single, 2)[0])
  })

  it('keeps no data black and never makes data black; the darkest ground is the ink', () => {
    const img = px([0, 0, 0], [3, 6, 2], [0, 9, 0], [250, 40, 40])
    expect(toneNisar(img, 4, 1, 'dual')).toBe(0.5)
    expect(at(img, 0)).toEqual([0, 0, 0])
    expect(at(img, 1)).toEqual([0, 0, 0])
    expect(at(img, 2)).toEqual(RADAR_INK)
    expect(at(img, 3)[0]).toBeGreaterThan(220)
    expect(toneNisar(px([0, 0, 0]), 1, 1, 'dual')).toBe(0)
  })

  it('does not stretch a uniform scene to full contrast', () => {
    const img = px([100, 9, 9], [104, 9, 9], [108, 9, 9])
    toneNisar(img, 3, 1, 'dual')
    expect(at(img, 2)[0] - at(img, 0)[0]).toBeLessThan(30)
  })
})
