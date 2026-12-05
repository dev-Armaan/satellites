/**
 * Which results' thanks bar shows (Colophon.tsx decideBar): the early one on a browser's first two results, the late
 * one from its third on, never beside the invite, never again once closed, and the same answer every time a place
 * remounts. The test runner has no localStorage, so this is the tab-memory path, which follows the same rules.
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { finishWelcome, resetAskForTests } from '@/lib/maker'
import { decideBar, finishBar, pressedSupport, resetBarForTests } from './Colophon'

describe('decideBar', () => {
  beforeEach(() => {
    resetBarForTests()
    resetAskForTests()
  })

  it('shows the early bar on the first two results, then the late one on every result until closed', () => {
    expect(decideBar('a', false)).toBe('early')
    expect(decideBar('b', false)).toBe('early')
    expect(decideBar('c', false)).toBe('late')
    expect(decideBar('d', false)).toBe('late')
    expect(decideBar('e', false)).toBe('late')
  })

  it('answers the same for a place it has decided (a remount, a report turning final)', () => {
    expect(decideBar('a', false)).toBe('early')
    decideBar('b', false)
    expect(decideBar('c', false)).toBe('late')
    expect(decideBar('c', false)).toBe('late')
    expect(decideBar('a', false)).toBe('early')
  })

  it('never shows again once closed, on a place already decided or a new one', () => {
    expect(decideBar('a', false)).toBe('early')
    finishBar()
    expect(decideBar('a', false)).toBe(null)
    expect(decideBar('b', false)).toBe(null)
    expect(decideBar('c', false)).toBe(null)
  })

  it('never shows beside the invite, which still counts as a result', () => {
    expect(decideBar('a', true)).toBe(null)
    expect(decideBar('b', true)).toBe(null)
    expect(decideBar('c', false)).toBe('late')
  })

  it('keeps coming after a press of the link elsewhere, and ends with a press of its own, early or late', () => {
    decideBar('a', false)
    pressedSupport('results') // the closing row, on the first result
    pressedSupport('share')
    pressedSupport('welcome')
    expect(decideBar('b', false)).toBe('early')
    pressedSupport('bar_early')
    expect(decideBar('b', false)).toBe(null)
    expect(decideBar('c', false)).toBe(null)
  })

  it('ends when the welcome banner is closed, not when its link is pressed', () => {
    finishWelcome(false)
    expect(decideBar('a', false)).toBe('early')
    finishWelcome(true)
    expect(decideBar('a', false)).toBe(null)
    expect(decideBar('b', false)).toBe(null)
  })
})
