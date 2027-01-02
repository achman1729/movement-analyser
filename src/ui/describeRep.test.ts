/**
 * Purpose: Unit tests for describeRep.ts.
 * How it works: It describes made-up reps and compares the texts. Runs with `pnpm test`, without a
 * browser.
 */
import { expect, it } from 'vitest'
import type { RepMeasures } from '../engine/measureReps'
import { describeRep, REP_COLUMNS } from './describeRep'

const rep: RepMeasures = {
  start: 15,
  bottom: 43,
  end: 66,
  knee: 51.6,
  thigh: 4.8,
  shin: 34,
  torso: 40.9,
  descent: 0.9,
  pause: 0.167,
  ascent: 0.7,
  drift: { value: 0.634, frame: 40 },
  heelRise: null,
  leanGrowth: null,
}

it('has one text for each column', () => {
  const texts = ['Parallel (5° above)', '52°', '41°', '0.9 s', '0.2 s', '0.7 s', '63% forward']
  expect(describeRep(rep)).toEqual(texts)
  expect(REP_COLUMNS).toHaveLength(texts.length)
})

it('names the other direction, and nothing at all', () => {
  const back = describeRep({ ...rep, thigh: -2, drift: { value: -0.4, frame: 40 } })
  expect([back[0], back.at(-1)]).toEqual(['Below parallel (2° below)', '40% back'])
  const none = describeRep({ ...rep, thigh: -0.3, drift: { value: 0.001, frame: 40 } })
  expect([none[0], none.at(-1)]).toEqual(['Parallel (level)', 'none'])
})

it('says what it cannot see', () => {
  const hidden = describeRep({ ...rep, thigh: null, knee: null, torso: null, drift: null })
  expect(hidden.filter((text) => text === 'not visible')).toHaveLength(4)
})
