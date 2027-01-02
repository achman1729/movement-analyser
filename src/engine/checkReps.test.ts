/**
 * Purpose: Unit tests for checkReps.ts.
 * How it works: It starts from a rep without any fault, and changes one measurement at a time, to
 * just before and just past its limit. Runs with `pnpm test`, without a browser.
 */
import { describe, expect, it } from 'vitest'
import { checkReps, type CheckName, type SetDetails } from './checkReps'
import type { RepMeasures } from './measureReps'

/** A rep with nothing wrong. */
const GOOD: RepMeasures = {
  start: 0,
  bottom: 10,
  end: 20,
  knee: 60,
  thigh: 4,
  shin: 34,
  torso: 35,
  descent: 1,
  pause: 0.1,
  ascent: 1,
  drift: { value: 0.1, frame: 8 },
  heelRise: { value: 0.02, frame: 9 },
  leanGrowth: { value: 1, frame: 12 },
}

const check = (reps: Partial<RepMeasures>[], details: Partial<SetDetails> = {}) =>
  checkReps(
    reps.map((rep) => ({ ...GOOD, ...rep })),
    { depthLimit: 8, hasBar: true, ...details },
  )

describe('checkReps', () => {
  it('points out nothing in good reps', () => {
    expect(check([{}, {}, {}])).toEqual([])
    expect(check([])).toEqual([])
  })

  it.each<[CheckName, number, Partial<RepMeasures>, Partial<RepMeasures>]>([
    ['shallow', 10, { thigh: 8 }, { thigh: 8.1 }],
    ['uneven', 10, { thigh: 7.5 }, { thigh: 8 }],
    [
      'hipsFirst',
      13,
      { leanGrowth: { value: 10, frame: 13 } },
      { leanGrowth: { value: 11, frame: 13 } },
    ],
    ['drift', 7, { drift: { value: 0.35, frame: 7 } }, { drift: { value: 0.36, frame: 7 } }],
    ['drift', 7, { drift: { value: -0.35, frame: 7 } }, { drift: { value: -0.36, frame: 7 } }],
    ['heels', 6, { heelRise: { value: 0.1, frame: 6 } }, { heelRise: { value: 0.11, frame: 6 } }],
    ['slower', 10, { ascent: 1.4 }, { ascent: 1.5 }],
  ])('points out %s, at frame %d, only past its limit', (name, frame, fine, wrong) => {
    // The first rep is the deepest, and the one to compare the speed with.
    const first = { thigh: name === 'uneven' ? -0.4 : 4 }
    expect(check([first, fine])).toEqual([])
    expect(check([first, wrong])).toEqual([{ check: name, rep: 1, frame }])
  })

  it('leaves out the drift when there is no bar', () => {
    expect(check([{ drift: { value: 0.6, frame: 7 } }], { hasBar: false })).toEqual([])
  })

  it('only calls a rep too shallow for your own limit', () => {
    expect(check([{ thigh: 25 }], { depthLimit: 30 })).toEqual([])
    expect(check([{ thigh: 25 }], { depthLimit: 20 })).toMatchObject([{ check: 'shallow' }])
    expect(check([{ thigh: -10 }], { depthLimit: 20 })).toEqual([])
  })

  it('accepts leaning forward to get up from a high squat', () => {
    const lean = { leanGrowth: { value: 25, frame: 13 } }
    expect(check([lean], { depthLimit: 30 })).toEqual([])
  })

  it('points out nothing that it could not see', () => {
    const hidden = { thigh: null, drift: null, heelRise: null, leanGrowth: null }
    expect(check([hidden, hidden])).toEqual([])
  })
})
