/**
 * Which photos will probably lead the panel, judged from the scene list alone: before any pass is matched and before
 * the cloud check at the place itself.
 *
 * Why guess: the archive takes 2 to 3 s to draw a photo, so the lead's has to be asked for the moment its scene is
 * known. The rule is the lead's own (lib/clearness.ts pickLead), read without the spot check. That check can still
 * overrule the first guess: a scene that is 30 % cloud has cloud over the place about three times in ten, and the photo
 * that then led was asked for ~2 s late (Cairo, 2026-12-27: Sentinel-2 at 29 % lost to Landsat at 9 %). So where the
 * first guess is not nearly cloud-free, the runner-up is named too. Pure.
 */
import { clarityTier, pickLead } from '@/lib/clearness'
import type { Capture } from '@/types'

/** Under this much cloud in the whole scene, the first guess is as good as sure. */
const SURE_CLOUD_PCT = 10
/** Two scenes of one satellite this close in time are neighbouring tiles of one pass: the same sky, no second guess. */
const SAME_PASS_MS = 10 * 60_000

/** At most `max` detailed captures, the likeliest lead first. None when every scene is clouded over (the clear cover leads). */
export function likelyLeads(detailed: readonly Capture[], max: number): Capture[] {
  const out: Capture[] = []
  let left = detailed.filter((c) => clarityTier(c) < 2)
  while (out.length < max && left.length) {
    const lead = pickLead(left.map((capture) => ({ capture, t: capture.datetime })))!.item.capture
    out.push(lead)
    if ((lead.cloudCoverPct ?? 100) < SURE_CLOUD_PCT) break
    left = left.filter((c) => !(c.norad === lead.norad && Math.abs(c.datetime - lead.datetime) < SAME_PASS_MS))
  }
  return out
}
