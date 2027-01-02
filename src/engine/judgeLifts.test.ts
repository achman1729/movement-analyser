/**
 * Purpose: Unit tests for judgeLifts.ts.
 * How it works: It makes sets with only a hip and a thigh angle. Runs with `pnpm test`, without a
 * browser.
 */
import { describe, expect, it } from 'vitest'
import type { SetAngles } from './angles'
import { deepestLift, judgeLifts } from './judgeLifts'
import type { RepMeasures } from './measureReps'

/** A clip with the height of the hip in every frame, where a larger number is lower. */
function clip(hips: (number | null)[], thighs: (number | null)[]): SetAngles {
  return {
    side: 'left',
    joints: hips.map((y) => (y === null ? null : { leftHip: { x: 0, y, visibility: 1 } })),
    angles: { knee: [], hip: [], thigh: thighs, torso: [], shin: [] },
  }
}
const NOTHING = clip([], [])
const rep = (thigh: number | null, bottom: number) => ({ thigh, bottom }) as RepMeasures

describe('judgeLifts', () => {
  it('only says yes or no when it is sure', () => {
    const lifts = judgeLifts(NOTHING, [-4.5, -4.4, 3.5, 3.6].map(rep))
    expect(lifts.map(({ verdict }) => verdict)).toEqual(['yes', 'unsure', 'unsure', 'no'])
    expect(deepestLift(lifts)).toEqual({ rep: 0, frame: 0, thigh: -4.5, verdict: 'yes' })
    expect(deepestLift(lifts.toReversed()).rep).toBe(0)
  })

  it('skips a rep with a hidden knee', () => {
    expect(judgeLifts(NOTHING, [rep(null, 3), rep(10, 9)])).toMatchObject([{ rep: 1, frame: 9 }])
  })

  it('takes the lowest moment of a clip that is cut short', () => {
    expect(judgeLifts(clip([5, null, 9, 7], [20, null, -8, 10]), [])).toEqual([
      { rep: null, frame: 2, thigh: -8, verdict: 'yes' },
    ])
  })

  it('finds nothing when the bottom is missing, hidden or not a squat', () => {
    expect(judgeLifts(clip([5, 7, 9], [20, 10, 0]), [])).toEqual([])
    expect(judgeLifts(clip([9, 7, 5], [0, 10, 20]), [])).toEqual([])
    expect(judgeLifts(clip([5, 9, 5], [20, null, 20]), [])).toEqual([])
    expect(judgeLifts(clip([5, 6, 5], [85, 80, 85]), [])).toEqual([])
    expect(judgeLifts(NOTHING, [])).toEqual([])
  })
})
