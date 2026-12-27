import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { likelySearch, MAX_AGE_MS, MAX_UNUSED, SETTLE_MS } from './likelySearch'

const paris = { lat: 48.8566, lon: 2.3522 }
const parma = { lat: 44.8015, lon: 10.3279 }

describe('likelySearch', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())
  const setup = (allowed = true) => {
    const begin = vi.fn((place: { lat: number; lon: number }, _now: number, signal: AbortSignal) => ({ place, signal }))
    return { begin, likely: likelySearch(begin, () => allowed) }
  }

  it('begins a place once it has stayed the likely one, and hands it to its search', () => {
    const { begin, likely } = setup()
    likely.suggest(paris)
    vi.advanceTimersByTime(SETTLE_MS - 1)
    expect(begin).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    const began = Date.now()
    vi.advanceTimersByTime(900)
    const guess = likely.take({ ...paris })
    expect(guess).toMatchObject({ now: began, archive: { place: paris } })
    expect(guess!.ctrl.signal.aborted).toBe(false)
    // Taken once: the next search of the place asks for itself.
    expect(likely.take(paris)).toBeUndefined()
  })

  it('asks nothing for places that only pass by, or a list that closes first', () => {
    const { begin, likely } = setup()
    likely.suggest(paris)
    vi.advanceTimersByTime(SETTLE_MS / 2)
    likely.suggest(parma)
    vi.advanceTimersByTime(SETTLE_MS / 2)
    likely.suggest(undefined)
    vi.advanceTimersByTime(5000)
    expect(begin).not.toHaveBeenCalled()
  })

  it('does not start over when more rows join the list, or when typing on leads to the same place', () => {
    const { begin, likely } = setup()
    likely.suggest(paris)
    vi.advanceTimersByTime(SETTLE_MS / 2)
    likely.suggest({ ...paris })
    vi.advanceTimersByTime(SETTLE_MS / 2)
    expect(begin).toHaveBeenCalledTimes(1)
    likely.suggest(undefined)
    likely.suggest({ ...paris })
    vi.advanceTimersByTime(SETTLE_MS)
    expect(begin).toHaveBeenCalledTimes(1)
    expect(likely.take(paris)).toBeDefined()
  })

  it('stops a guess that another place replaces, or that another search passes over', () => {
    const { begin, likely } = setup()
    likely.suggest(paris)
    vi.advanceTimersByTime(SETTLE_MS)
    likely.suggest(parma)
    vi.advanceTimersByTime(SETTLE_MS)
    expect(begin.mock.calls.map((c) => c[2].aborted)).toEqual([true, false])
    expect(likely.take(paris)).toBeUndefined()
    expect(begin.mock.calls[1][2].aborted).toBe(true)
  })

  it('a search before the wait is over leaves nothing to begin later', () => {
    const { begin, likely } = setup()
    likely.suggest(paris)
    expect(likely.take(paris)).toBeUndefined()
    vi.advanceTimersByTime(5000)
    expect(begin).not.toHaveBeenCalled()
  })

  it('does not use an old guess, and begins it anew when it is suggested again', () => {
    const { begin, likely } = setup()
    likely.suggest(paris)
    vi.advanceTimersByTime(SETTLE_MS + MAX_AGE_MS)
    likely.suggest(undefined)
    likely.suggest(paris)
    vi.advanceTimersByTime(SETTLE_MS)
    expect(begin).toHaveBeenCalledTimes(2)
    vi.advanceTimersByTime(MAX_AGE_MS)
    expect(likely.take(paris)).toBeUndefined()
    expect(begin.mock.calls[1][2].aborted).toBe(true)
  })

  it('stops guessing after enough unused ones, until a search', () => {
    const { begin, likely } = setup()
    const browse = (n: number) => {
      for (let i = 0; i < n; i++) {
        likely.suggest({ lat: i, lon: 0 })
        vi.advanceTimersByTime(SETTLE_MS)
      }
    }
    browse(MAX_UNUSED + 5)
    expect(begin).toHaveBeenCalledTimes(MAX_UNUSED)
    likely.take(paris)
    browse(1)
    expect(begin).toHaveBeenCalledTimes(MAX_UNUSED + 1)
  })

  it('begins nothing where it is not allowed (data is to be saved)', () => {
    const { begin, likely } = setup(false)
    likely.suggest(paris)
    vi.advanceTimersByTime(5000)
    expect(begin).not.toHaveBeenCalled()
  })
})
