/**
 * Purpose: Unit tests for describeMobility.ts.
 * How it works: Runs with `pnpm test`, without a browser.
 */
import { expect, it } from 'vitest'
import type { Mobility } from '../engine/mobility'
import { adviseMobility, describeMobility } from './describeMobility'

const GOOD: Mobility = { thigh: 15, squats: 3, spread: 2, heelsUp: 0, date: '2027-01-01' }

it('says what it found and what that means', () => {
  expect(describeMobility(GOOD)).toBe(
    'On 2027-01-01, your thighs went down to 15° above level. A squat is deep enough for you from 20° above level, and deeper is fine too.',
  )
  expect(describeMobility({ ...GOOD, thigh: -3 })).toContain('down to 3° below level')
  expect(describeMobility({ ...GOOD, thigh: 0.2 })).toContain('down to level.')
})

it('only gives advice when something can be better', () => {
  expect(adviseMobility(GOOD)).toEqual([])
  expect(adviseMobility({ ...GOOD, squats: 1, spread: 9, heelsUp: 1 })).toHaveLength(3)
})
