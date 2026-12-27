import { describe, expect, it } from 'vitest'
import type { Capture } from '@/types'
import { likelyLeads } from './likelyLeads'

const DAY = 86_400_000
const cap = (id: string, norad: number, day: number, cloudCoverPct: number, gsdM = 10): Capture =>
  ({ id, norad, datetime: day * DAY, cloudCoverPct, gsdM, collection: gsdM === 10 ? 'sentinel-2-l2a' : 'landsat-c2-l2' }) as Capture
const ids = (caps: Capture[], max = 2) => likelyLeads(caps, max).map((c) => c.id)

describe('likelyLeads (whose photo to ask for before the cloud check)', () => {
  it('names the runner-up when the first guess may be cloud at the place', () => {
    expect(ids([cap('l9', 3, 1, 9, 30), cap('s2c', 2, 3, 100), cap('s2a', 1, 5, 29)])).toEqual(['s2a', 'l9'])
  })

  it('is content with one when the first guess is nearly cloud-free', () => {
    expect(ids([cap('a', 1, 1, 5), cap('b', 2, 4, 60)])).toEqual(['a'])
  })

  it('does not take the next tile of the same pass for a second guess', () => {
    const next = { ...cap('a-next', 1, 5, 31), datetime: 5 * DAY - 15_000 }
    expect(ids([cap('a', 1, 5, 29), next, cap('b', 2, 2, 60)])).toEqual(['a', 'b'])
  })

  it('names nothing when every scene is clouded over, and never more than asked', () => {
    expect(ids([cap('a', 1, 1, 82), cap('b', 2, 4, 95)])).toEqual([])
    expect(ids([cap('a', 1, 1, 30), cap('b', 2, 4, 40)], 1)).toEqual(['a'])
  })
})
