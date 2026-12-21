/**
 * Whether the time-lapse is open, and how it was asked for. A store of its own, outside the time-lapse's chunk: the
 * results screen, the photo viewer and a `?tl=` link all open it, and none of them should load the player (or the
 * frame selection behind it) before someone asks. The player's chunk is fetched when `open` is first set.
 */
import { create } from 'zustand'
/**
 * Its two versions: `long`, a Landsat photo about every three years since the 1980s (imagery/longLapse.ts), and
 * `yearly`, a sharper Sentinel-2 photo a year since 2015 (imagery/timelapse.ts). Never mixed in one loop.
 */
export type TimelapseVersion = 'long' | 'yearly'

/** Where it was opened from: the results' row, the photo viewer, or a link that carries `tl`. */
export type TimelapseFrom = 'results' | 'viewer' | 'link'

interface TimelapseUi {
  /** `version`: the one to open on; without it the player chooses by the place */
  open: { from: TimelapseFrom; version?: TimelapseVersion } | null
  /** A `?tl=` link's request, waiting for the report it belongs to */
  pending: TimelapseVersion | null
  show: (from: TimelapseFrom, version?: TimelapseVersion) => void
  close: () => void
  request: (wanted: TimelapseVersion | null) => void
}

export const useTimelapseUi = create<TimelapseUi>((set) => ({
  open: null,
  pending: null,
  show: (from, version) => set({ open: { from, version }, pending: null }),
  close: () => set({ open: null }),
  request: (pending) => set({ pending }),
}))

/**
 * The time-lapse a link asks for, if any: the version its sender saw. `tl=1` is the yearly one, the only one there was
 * when those links were made (and `tl=years`, which early links carried).
 */
export function timelapseParam(search: string): TimelapseVersion | null {
  const v = new URLSearchParams(search).get('tl')
  return v === 'long' ? 'long' : v === '1' || v === 'years' ? 'yearly' : null
}
