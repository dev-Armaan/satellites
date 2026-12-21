/**
 * Which Sentinel-2 scenes make one whole picture of the long time-lapse's square (longLapse.ts).
 *
 * Why a scene is not enough: Sentinel-2 is published in tiles, and one place in six (São Paulo, Houston, Johannesburg;
 * 40 places counted, 2026-12-21) has the edge of its tile inside a 15 km square, so no single scene holds it. The
 * neighbouring tiles of one pass were taken seconds apart and every crop is cut on the place's own grid, so they join
 * pixel to pixel (lapseWork.ts joinCrops). One scene is always taken where one covers the square: it is one request.
 */
import { mosaicDate } from '@/lib/geoCore'
import type { LatLon } from '@/types'
import { sceneOf, type Scene } from './timelapse'

type Ring = readonly (readonly number[])[]
export interface TileItem {
  id: string
  properties?: Record<string, unknown>
  geometry?: { type: string; coordinates: unknown }
}

/** Points a side of the grid that stands for the square. */
const GRID = 7
/** The most tiles that can meet in a square, two UTM zones' edges apart. */
const MOST = 4

function within(ring: Ring, x: number, y: number): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

/** Each pass (one orbit, one day) whose scenes cover the whole square, as one scene; `parts` when it took several. */
export function sharpPasses(items: readonly TileItem[], place: LatLon, square: Ring): Scene[] {
  const xs = square.map((p) => p[0])
  const ys = square.map((p) => p[1])
  const [w, e, s, n] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const points = Array.from({ length: GRID * GRID }, (_, i) => [w + ((e - w) * (i % GRID)) / (GRID - 1), s + ((n - s) * Math.floor(i / GRID)) / (GRID - 1)])
  const passes = new Map<string, { scene: Scene; holds: Set<number> }[]>()
  for (const item of items) {
    const scene = sceneOf(item)
    const g = item.geometry
    if (!scene || !g) continue
    const rings = (g.type === 'Polygon' ? [(g.coordinates as Ring[])[0]] : g.type === 'MultiPolygon' ? (g.coordinates as Ring[][]).map((p) => p[0]) : []) as Ring[]
    const holds = new Set(points.flatMap(([x, y], i) => (rings.some((r) => within(r, x, y)) ? [i] : [])))
    const key = `${scene.orbit}/${mosaicDate(scene.t, place.lon)}`
    const list = passes.get(key)
    if (list) list.push({ scene, holds })
    else passes.set(key, [{ scene, holds }])
  }
  return [...passes.values()].flatMap((list) => {
    // The scene that adds the most ground, then the next: the first alone where it covers the square.
    const left = new Set(points.keys())
    const parts: Scene[] = []
    while (left.size && parts.length < MOST) {
      const adds = (c: { holds: Set<number> }) => [...c.holds].filter((i) => left.has(i)).length
      const best = [...list].sort((a, b) => adds(b) - adds(a) || (a.scene.id < b.scene.id ? -1 : 1))[0]
      if (!adds(best)) return []
      for (const i of best.holds) left.delete(i)
      parts.push(best.scene)
    }
    if (left.size) return []
    if (parts.length === 1) return parts
    return [{ ...parts[0], cloud: Math.max(...parts.map((p) => p.cloud)), tile: parts.map((p) => p.tile).sort().join('+'), parts: parts.map((p) => p.id) }]
  })
}
