/**
 * Purpose: Unit tests for correctKnee.ts.
 * How it works: It compares the corrected angles with angles measured by hand on the same frames.
 * Runs with `pnpm test`, without a browser.
 */
import { describe, expect, it } from 'vitest'
import { correctKnee, KNEE_OFFSET } from './correctKnee'

/** What the model and the hand measured on the same frames: standing, halfway and at the bottom. */
const MEASURED = [
  { model: 177.4, hand: 176.5 },
  { model: 90.7, hand: 83.9 },
  { model: 57.0, hand: 48.7 },
  { model: 179.5, hand: 179.4 },
  { model: 91.8, hand: 88.2 },
  { model: 54.5, hand: 51.2 },
  { model: 178.0, hand: 179.5 },
  { model: 93.8, hand: 88.8 },
  { model: 60.9, hand: 54.1 },
]

describe('correctKnee', () => {
  it.each(MEASURED)('brings $model close to $hand, measured by hand', ({ model, hand }) => {
    expect(Math.abs(correctKnee(model) - hand)).toBeLessThan(5)
  })

  it('leaves a straight knee alone', () => {
    expect(correctKnee(180)).toBe(180)
  })

  it('takes off half as much halfway to a right angle, and no more below it', () => {
    expect(correctKnee(135)).toBeCloseTo(135 - KNEE_OFFSET / 2)
    expect(correctKnee(90)).toBeCloseTo(90 - KNEE_OFFSET)
    expect(correctKnee(40)).toBeCloseTo(40 - KNEE_OFFSET)
  })

  it('never goes below 0', () => {
    expect(correctKnee(2)).toBe(0)
  })
})
