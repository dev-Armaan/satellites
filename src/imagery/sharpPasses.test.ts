import { describe, expect, it } from 'vitest'
import { joinCrops } from './lapseWork'
import { sharpPasses, type TileItem } from './sharpPasses'

const PLACE = { lat: 0.5, lon: 0.5 }
const box = (w: number, s: number, e: number, n: number) => [[w, s], [e, s], [e, n], [w, n], [w, s]]
const tile = (name: string, date: string, ring: number[][], cloud = 0): TileItem => ({
  id: `S2B_${name}_${date}`,
  properties: { datetime: `${date}T07:00:00Z`, 'eo:cloud_cover': cloud, 's2:mgrs_tile': name, 'sat:relative_orbit': 20, platform: 'Sentinel-2B' },
  geometry: { type: 'Polygon', coordinates: [ring] },
})
const SQUARE = box(0, 0, 1, 1)
const WEST = box(-1, -1, 0.6, 2)
const EAST = box(0.4, -1, 2, 2)

describe('one pass, one picture', () => {
  it('is one scene where one covers the square, and two tiles where it takes two', () => {
    const [alone] = sharpPasses([tile('W', '2023-07-10', WEST), tile('ALL', '2023-07-10', box(-1, -1, 2, 2))], PLACE, SQUARE)
    expect(alone.id).toContain('ALL')
    expect(alone.parts).toBeUndefined()
    const [both] = sharpPasses([tile('W', '2023-07-10', WEST, 1), tile('E', '2023-07-10', EAST, 7)], PLACE, SQUARE)
    expect([...both.parts!].sort()).toEqual(['S2B_E_2023-07-10', 'S2B_W_2023-07-10'])
    expect(both.cloud).toBe(7)
  })

  it('never joins two days, and leaves out a pass with a gap', () => {
    expect(sharpPasses([tile('W', '2023-07-10', WEST), tile('E', '2023-07-15', EAST)], PLACE, SQUARE)).toEqual([])
    expect(sharpPasses([tile('W', '2023-07-10', box(-1, -1, 0.4, 2)), tile('E', '2023-07-10', box(0.8, -1, 2, 2))], PLACE, SQUARE)).toEqual([])
  })

  it('joins the pictures without the dim rim along a tile’s edge', () => {
    const side = 64
    // West holds columns up to 48, its last three dimmed (into the block before the edge); east starts at 10, likewise.
    const crop = (v: (x: number) => number) => Uint8ClampedArray.from({ length: side * side * 4 }, (_, i) => (i % 4 === 3 ? 255 : v((i >> 2) % side)))
    const west = crop((x) => (x < 45 ? 100 : x < 48 ? 30 : 0))
    const east = crop((x) => (x < 10 ? 0 : x < 13 ? 30 : 100))
    expect(joinCrops([west, east], side).filter((v, i) => i % 4 < 3 && v !== 100)).toHaveLength(0)
  })
})
