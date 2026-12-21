/**
 * The credit a loop's pictures ask for, as each archive words it: English in every language. The Copernicus data
 * policy asks for the data's years; the U.S. Geological Survey for its name (Landsat is in the public domain).
 */
import type { Frame } from '@/imagery/timelapse'

export function creditOf(frames: readonly Pick<Frame, 'date' | 'scene'>[]): string {
  const years = frames.filter((f) => !f.scene.platform.startsWith('Landsat')).map((f) => f.date.slice(0, 4))
  if (!years.length) return 'Landsat images courtesy of the U.S. Geological Survey'
  const [a, b] = [years[0], years[years.length - 1]]
  const sentinel = `Contains modified Copernicus Sentinel data ${a === b ? a : `${a}–${b}`}`
  // Short beside the other: the two share one line of a phone's video.
  return years.length < frames.length ? `Landsat: USGS · ${sentinel}` : sentinel
}
