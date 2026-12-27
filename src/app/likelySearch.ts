/**
 * The search a visitor is about to make, begun while the suggestion list is still up.
 *
 * Why: a search's wait is its lead photo (the archive draws each one on demand, 2 to 3 s), and that photo can only be
 * asked for once the scene list has answered. The list of suggestions already says which place is coming: the
 * highlighted row, else the first (what Enter would choose). Asked a second earlier, the photo is there a second
 * sooner (2026-12-27, the real app against the archive, Enter 1 s after the list: 2.8 s → 1.9 s at the median).
 *
 * Most of what is typed is never searched, and the archive is a free public service, so a guess is kept small:
 *  - only what the lead photo needs is begun (engine/report.ts beginArchive: the scene list, then one photo), not the
 *    pass search, the cloud masks, the weather checks or the then-and-now pair;
 *  - only once the same place has been the likely one for SETTLE_MS: not at every key, nor under a passing pointer;
 *  - a guess that another place replaces is stopped, and after MAX_UNUSED of them with no search no more are begun.
 *
 * Nothing of a guess reaches the store or the screen: the controller's runReport takes it when that very place is
 * searched, and it is never counted as a search. Pure: what beginning means is handed in, so a test drives it.
 */

/** How long a place has to stay the likely one before anything is asked for it. */
export const SETTLE_MS = 250
/** A guess older than this is not used: its week would end too long before the search. */
export const MAX_AGE_MS = 2 * 60_000
/** Guesses begun since the last search, at most. */
export const MAX_UNUSED = 8

interface Point {
  lat: number
  lon: number
}

export interface Guess<A> {
  /** The end of its week: the search that takes it over uses the same one */
  now: number
  /** Stops it; the search that takes it over makes it its own */
  ctrl: AbortController
  archive: A
}

export interface LikelySearch<P extends Point, A> {
  /** The place that would be searched now, or undefined when the list is closed or out of date. */
  suggest(place: P | undefined): void
  /** A search of `place` starts: its guess if there is one. Any other is stopped. */
  take(place: Point): Guess<A> | undefined
}

const same = (a: Point | undefined, b: Point | undefined) => !!a && !!b && a.lat === b.lat && a.lon === b.lon

export function likelySearch<P extends Point, A>(begin: (place: P, now: number, signal: AbortSignal) => A, allowed: () => boolean = () => true): LikelySearch<P, A> {
  let guess: (Guess<A> & { place: P }) | undefined
  let waiting: { place: P; timer: ReturnType<typeof setTimeout> } | undefined
  let unused = 0

  const stopWaiting = () => {
    clearTimeout(waiting?.timer)
    waiting = undefined
  }
  const fresh = () => !!guess && Date.now() - guess.now < MAX_AGE_MS

  return {
    suggest(place) {
      if (same(place, waiting?.place)) return
      stopWaiting()
      // A closed list keeps its guess: a choice closes the list too, and typing on often leads to the same place.
      if (!place || (same(place, guess?.place) && fresh())) return
      const timer = setTimeout(() => {
        waiting = undefined
        guess?.ctrl.abort()
        guess = undefined
        if (unused >= MAX_UNUSED || !allowed()) return
        unused++
        const now = Date.now()
        const ctrl = new AbortController()
        guess = { place, now, ctrl, archive: begin(place, now, ctrl.signal) }
      }, SETTLE_MS)
      waiting = { place, timer }
    },
    take(place) {
      stopWaiting()
      unused = 0
      const taken = guess
      guess = undefined
      if (taken && same(taken.place, place) && Date.now() - taken.now < MAX_AGE_MS) return taken
      taken?.ctrl.abort()
      return undefined
    },
  }
}
