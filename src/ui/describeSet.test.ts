/**
 * Purpose: Unit tests for describeSet.ts.
 * How it works: It sums up made-up sets and compares the texts. Runs with `pnpm test`, without a
 * browser.
 */
import { expect, it } from 'vitest'
import type { RepMeasures } from '../engine/measureReps'
import { describeFlags, describeSet } from './describeSet'

const rep = (thigh: number | null, ascent = 0.7): RepMeasures => ({
  start: 0,
  bottom: 10,
  end: 20,
  knee: 60,
  thigh,
  shin: 34,
  torso: 35,
  descent: 0.9,
  pause: 0.1,
  ascent,
  drift: null,
  heelRise: null,
  leanGrowth: null,
})

it('counts the depths and averages the times', () => {
  const text = describeSet([rep(20), rep(4), rep(5), rep(-3, 1.1)])
  expect(text).toBe(
    '1 chair height, 2 parallel, 1 below parallel. On average 0.9 s down and 0.8 s up.',
  )
})

it('leaves out the depths that did not happen', () => {
  expect(describeSet([rep(4)])).toBe('1 parallel. On average 0.9 s down and 0.7 s up.')
  expect(describeSet([rep(null)])).toMatch(/^Depth not visible\./)
})

it('says how much there is to look at', () => {
  expect([0, 1, 3].map(describeFlags)).toEqual([
    'Nothing to point out in this set.',
    '1 thing to look at. Press a rep to go there.',
    '3 things to look at. Press a rep to go there.',
  ])
})
