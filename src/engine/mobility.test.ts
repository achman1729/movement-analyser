/**
 * Purpose: Unit tests for mobility.ts.
 * How it works: It makes up a few squats of different depths. Runs with `pnpm test`, without a
 * browser.
 */
import { describe, expect, it } from 'vitest'
import type { RepMeasures } from './measureReps'
import { measureMobility, ownLimit, type Mobility } from './mobility'

const rep = (thigh: number | null, heel: number | null = 0): RepMeasures => ({
  start: 0,
  bottom: 10,
  end: 20,
  knee: 60,
  thigh,
  shin: 34,
  torso: 35,
  descent: 1,
  pause: 1,
  ascent: 1,
  drift: null,
  heelRise: heel === null ? null : { value: heel, frame: 10 },
  leanGrowth: null,
})

describe('measureMobility', () => {
  it('takes the squat in the middle, and counts the heels that came up', () => {
    const reps = [rep(18), rep(14, 0.2), rep(15, null), rep(null)]
    expect(measureMobility(reps, '2027-01-01')).toEqual({
      thigh: 15,
      squats: 3,
      spread: 4,
      heelsUp: 1,
      date: '2027-01-01',
    })
  })

  it('finds nothing in a video without squats', () => {
    expect(measureMobility([], '2027-01-01')).toBeNull()
  })
})

it('asks for your own depth, and never for more than parallel', () => {
  const mobility = (thigh: number) => ({ thigh }) as Mobility
  expect(ownLimit(mobility(15))).toBe(20)
  expect(ownLimit(mobility(-20))).toBe(8)
})
