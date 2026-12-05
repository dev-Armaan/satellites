/**
 * The welcome banner's rule (maker.ts welcomeOnOpen): only a browser that has seen a result before, never once an ask
 * has been closed, never again once the welcome is over. The test runner has no localStorage, so this is the
 * tab-memory path, which follows the same rules.
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { finishWelcome, readAsk, resetAskForTests, welcomeOnOpen, writeAsk } from './maker'

describe('welcomeOnOpen', () => {
  beforeEach(() => resetAskForTests())

  it('greets only a browser that has seen a result before', () => {
    expect(welcomeOnOpen()).toBe(false)
    writeAsk({ ...readAsk(), results: 1 })
    expect(welcomeOnOpen()).toBe(true)
  })

  it('never greets someone who closed the results bar or pressed its link', () => {
    writeAsk({ results: 4, done: true, welcomed: false })
    expect(welcomeOnOpen()).toBe(false)
  })

  it('stops once closed, which ends the bar too', () => {
    writeAsk({ ...readAsk(), results: 2 })
    finishWelcome(true)
    expect(welcomeOnOpen()).toBe(false)
    expect(readAsk()).toEqual({ results: 2, done: true, welcomed: true })
  })

  it('stops once its link is pressed, which leaves the bar to come', () => {
    writeAsk({ ...readAsk(), results: 2 })
    finishWelcome(false)
    expect(welcomeOnOpen()).toBe(false)
    expect(readAsk()).toEqual({ results: 2, done: false, welcomed: true })
  })
})
