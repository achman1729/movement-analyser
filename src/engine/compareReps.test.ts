/**
 * Purpose: Unit tests for compareReps.ts.
 * How it works: It changes one measurement at a time. Runs with `pnpm test`, without a browser.
 */
import drawnSquat from '/fixtures/drawn-squat-3s.json?raw'
import { describe, expect, it } from 'vitest'
import { compareReps, repsOf } from './compareReps'
import type { RepMeasures } from './measureReps'
import { recordingFromJson } from './recording'

const rep = (changes: Partial<RepMeasures> = {}): RepMeasures => ({
  start: 0,
  bottom: 10,
  end: 20,
  knee: 60,
  thigh: 4,
  shin: 34,
  torso: 36,
  descent: 1,
  pause: 0.1,
  ascent: 1,
  drift: null,
  heelRise: null,
  leanGrowth: null,
  ...changes,
})
const ways = (before: RepMeasures[], after: RepMeasures[]) =>
  compareReps(before, after).map(({ way }) => way)

describe('compareReps', () => {
  it('compares the middle reps, whatever one odd rep does', () => {
    const flat = [rep(), rep({ torso: 38 }), rep()]
    const raised = [rep({ torso: 30 }), rep({ torso: 30, ascent: 1.3 }), rep({ ascent: 1.3 })]
    const changes = compareReps(flat, raised)
    expect(changes.map((c) => [c.measure, c.before.middle, c.after.middle, c.way])).toEqual([
      ['torso', 36, 30, -1],
      ['thigh', 4, 4, 0],
      ['shin', 34, 34, 0],
      ['descent', 1, 1, 0],
      ['ascent', 1, 1.3, 1],
    ])
  })

  it('calls nothing a change that is smaller than the spread between the reps', () => {
    const wild = [rep({ torso: 20 }), rep({ torso: 40 }), rep({ torso: 50 })]
    const [torso] = compareReps([rep(), rep(), rep()], wild)
    expect(torso).toMatchObject({ before: { spread: 0 }, after: { middle: 40 }, way: 0 })
    expect(torso.after.spread).toBeCloseTo(12.5, 1)
  })

  it('needs a larger difference between two single reps', () => {
    const before = [rep(), rep()]
    const after = rep({ torso: 40 })
    expect(ways(before, [after, after])[0]).toBe(1)
    expect(ways([rep()], [after])[0]).toBe(0)
    expect(ways([rep()], [rep({ torso: 41 })])[0]).toBe(1)
  })

  it('leaves out what it could not see', () => {
    const hidden = rep({ thigh: null })
    expect(compareReps([hidden], [rep()]).map(({ measure }) => measure)).not.toContain('thigh')
    expect(compareReps([rep()], [])).toEqual([])
  })
})

it('measures the reps of a past set, but only from the side', () => {
  const set = recordingFromJson(drawnSquat)
  expect(repsOf({ ...set, view: 'side' }, 33)).toHaveLength(1)
  expect(repsOf({ ...set, view: 'front' }, 33)).toEqual([])
  expect(repsOf(null, 33)).toEqual([])
})
