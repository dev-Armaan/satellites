/**
 * The credit a loop's pictures ask for, as each archive words it: English in every language. The Copernicus data
 * policy asks for the data's years; the U.S. Geological Survey for its name (Landsat is in the public domain).
 */
import type { Frame } from '@/imagery/timelapse'

export function creditOf(frames: readonly Pick<Frame, 'date' | 'scene'>[]): string {
  if (frames[0].scene.platform.startsWith('Landsat')) return 'Landsat images courtesy of the U.S. Geological Survey'
  const a = frames[0].date.slice(0, 4)
  const b = frames[frames.length - 1].date.slice(0, 4)
  return `Contains modified Copernicus Sentinel data ${a === b ? a : `${a}–${b}`}`
}
