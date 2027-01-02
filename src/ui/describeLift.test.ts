/**
 * Purpose: Unit tests for describeLift.ts.
 * How it works: It names a few lifts. Runs with `pnpm test`.
 */
import { expect, it } from 'vitest'
import { describeThigh, explainLifts, nameLift } from './describeLift'

const lift = (thigh: number, rep: number | null = 0) =>
  ({ rep, frame: 9, thigh, verdict: 'unsure' }) as const

it('says where the thigh was', () => {
  expect([-3.2, 0.3, 5.6].map((thigh) => describeThigh(lift(thigh)))).toEqual([
    'Thigh 3° below level',
    'Thigh level',
    'Thigh 6° above level',
  ])
})

it('names a rep, or the lowest moment of a clip without one', () => {
  expect(nameLift(lift(0, 2))).toBe('Rep 3')
  expect(nameLift(lift(0, null))).toBe('Lowest moment')
})

it('explains when there is no whole squat', () => {
  expect(explainLifts(0, 0)).toContain('No squat found')
  expect(explainLifts(0, 1)).toContain('lowest moment')
  expect(explainLifts(2, 2)).toBeNull()
})
