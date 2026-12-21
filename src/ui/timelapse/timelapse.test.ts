import { describe, expect, it } from 'vitest'
import { LAYER_RANK } from '@/lib/backStack'
import { timelapseParam, useTimelapseUi } from '@/state/timelapse'
import { hasTimelapse } from '@/ui/results/TimelapseEntry'
import type { Capture, Report } from '@/types'
import { creditOf } from './credit'
import { timelapseLink } from './link'

describe('the time-lapse link', () => {
  it('is the place link plus tl, with the place rounded like every share', () => {
    const url = new URL(timelapseLink('https://www.watched.earth', { label: 'Groom Lake, Nevada', lat: 37.23512, lon: -115.81117 }, 'yearly'))
    expect(url.origin + url.pathname).toBe('https://www.watched.earth/')
    expect(Object.fromEntries(url.searchParams)).toEqual({ q: '37.24,-115.81', n: 'Groom Lake, Nevada', tl: '1' })
    expect(timelapseParam(url.search)).toBe('yearly')
  })

  it('opens the version it was shared from', () => {
    const url = new URL(timelapseLink('https://www.watched.earth', { label: 'Dubai', lat: 25.1, lon: 55.165 }, 'long'))
    expect(url.searchParams.get('tl')).toBe('long')
    expect(timelapseParam(url.search)).toBe('long')
  })

  it('reads tl, and nothing else as a request', () => {
    expect(timelapseParam('?q=1,2&tl=years')).toBe('yearly') // early links
    expect(timelapseParam('?q=1,2&tl=seasons')).toBeNull()
    expect(timelapseParam('?q=1,2')).toBeNull()
  })
})

describe('where the time-lapse is offered', () => {
  const report = (captures: Partial<Capture>[], clearCover?: Partial<Capture>) => ({ report: { captures, clearCover } as unknown as Report })

  it('needs a Sentinel-2 photo of the place: this week’s, or the last clear look', () => {
    expect(hasTimelapse(report([{ collection: 'gibs-viirs-noaa20' }, { collection: 'sentinel-2-l2a' }]))).toBe(true)
    expect(hasTimelapse(report([{ collection: 'landsat-c2-l2' }], { collection: 'sentinel-2-l2a' }))).toBe(true)
    expect(hasTimelapse(report([{ collection: 'landsat-c2-l2' }, { collection: 'sentinel-1-rtc' }]))).toBe(false) // open ocean, or Landsat only
    expect(hasTimelapse(report([]))).toBe(false)
  })
})

describe('the open state', () => {
  it('opens from a link’s request, and closes', () => {
    const ui = useTimelapseUi.getState()
    ui.request('long')
    expect(useTimelapseUi.getState().pending).toBe('long')
    ui.show('link', 'long')
    expect(useTimelapseUi.getState()).toMatchObject({ open: { from: 'link', version: 'long' }, pending: null })
    ui.close()
    expect(useTimelapseUi.getState().open).toBeNull()
  })

  it('is drawn over the photo viewer and under the share sheet', () => {
    expect(LAYER_RANK.timelapse).toBeGreaterThan(LAYER_RANK.lightbox)
    expect(LAYER_RANK.timelapse).toBeLessThan(LAYER_RANK.share)
  })
})

describe('the credit', () => {
  const frame = (date: string, platform: string) => ({ date, scene: { id: date, t: Date.parse(date), cloud: 0, tile: '', orbit: 1, platform } })
  it('is the archive’s own wording for each version', () => {
    expect(creditOf([frame('2015-10-22', 'Sentinel-2A'), frame('2026-09-04', 'Sentinel-2C')])).toBe('Contains modified Copernicus Sentinel data 2015–2026')
    expect(creditOf([frame('2026-01-02', 'Sentinel-2A'), frame('2026-09-04', 'Sentinel-2C')])).toBe('Contains modified Copernicus Sentinel data 2026')
    expect(creditOf([frame('1984-05-15', 'Landsat 5'), frame('2026-06-04', 'Landsat 8')])).toBe('Landsat images courtesy of the U.S. Geological Survey')
    // The Sentinel years are the Sentinel frames' own, not the loop's.
    expect(creditOf([frame('1984-05-15', 'Landsat 5'), frame('2017-06-01', 'Sentinel-2A'), frame('2026-06-04', 'Sentinel-2B')])).toBe('Landsat: USGS · Contains modified Copernicus Sentinel data 2017–2026')
  })
})
