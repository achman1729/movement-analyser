/**
 * Purpose: Unit tests for describeChange.ts.
 * How it works: It writes down changes of each kind, in both directions. Runs with `pnpm test`.
 */
import { expect, it } from 'vitest'
import { COMPARED, type Change, type Compared } from '../engine/compareReps'
import { changeRow, describeChanges } from './describeChange'

const change = (measure: Compared, before: number, after: number): Change => ({
  measure,
  before: { middle: before, spread: 0 },
  after: { middle: after, spread: 0 },
  way: Math.sign(after - before) as Change['way'],
})

it('writes one row of the table', () => {
  expect(changeRow(change('torso', 36.4, 30.4))).toEqual(['Torso lean', '36°', '30°', '−6°'])
  expect(changeRow(change('ascent', 1, 1.34))).toEqual(['Way up', '1.0 s', '1.3 s', '+0.3 s'])
  expect(changeRow(change('thigh', -0.2, -0.2))).toEqual([
    'Thigh above level',
    '0°',
    '0°',
    'about the same',
  ])
  const wide = { ...change('shin', 30, 36), before: { middle: 30, spread: 1.7 } }
  expect(changeRow(wide)[1]).toBe('30° ± 2°')
})

it('says in words what went up and what went down', () => {
  const up = COMPARED.flatMap((measure) => describeChanges([change(measure, 1, 5)]))
  expect(up).toEqual([
    'You leaned 4° further forward.',
    'You stopped 4° higher.',
    'Your shins leaned 4° further forward.',
    'Going down took 4.0 s longer.',
    'Coming up took 4.0 s longer.',
  ])
  const down = COMPARED.flatMap((measure) => describeChanges([change(measure, 5, 1)]))
  expect(down).toEqual([
    'You leaned 4° less forward.',
    'You went 4° deeper.',
    'Your shins leaned 4° less forward.',
    'Going down was 4.0 s faster.',
    'Coming up was 4.0 s faster.',
  ])
})

it('warns when the depth may explain the lean, and says when nothing changed', () => {
  const both = describeChanges([change('torso', 36, 30), change('thigh', 4, 12)])
  expect(both.at(-1)).toContain('also changes how far you lean')
  expect(describeChanges([change('torso', 36, 36)])).toEqual(['Nothing clearly changed.'])
})
