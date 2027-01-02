/**
 * Purpose: Unit tests for overlayReps.ts.
 * How it works: It makes a figure of a few joints. Runs with `pnpm test`, without a browser.
 */
import { expect, it } from 'vitest'
import type { SetAngles } from './angles'
import { boxAround, figureAt, frameAt } from './overlayReps'
import type { Skeleton } from './types'

const at = (x: number, y: number) => ({ x, y, visibility: 1 })
const setOf = (joints: (Skeleton | null)[]) => ({ side: 'left', joints }) as SetAngles
const REP = { start: 10, bottom: 20, end: 40 }

it('puts the bottom of every rep halfway', () => {
  expect([0, 0.25, 0.5, 0.75, 1].map((progress) => frameAt(REP, progress))).toEqual([
    10, 15, 20, 30, 40,
  ])
})

it('measures the figure from the ankle, without the hidden joints', () => {
  const set = setOf([
    { leftHip: at(90, 50), leftKnee: at(120, 60), leftAnkle: at(100, 100) },
    { leftHip: at(90, 50), leftKnee: at(120, 60) },
    null,
  ])
  expect(figureAt(set, 0)).toEqual([
    [
      { x: -10, y: -50 },
      { x: 20, y: -40 },
    ],
    [
      { x: 20, y: -40 },
      { x: 0, y: 0 },
    ],
  ])
  expect(figureAt(set, 1)).toEqual([])
  expect(figureAt(set, 2)).toEqual([])
})

it('finds a box that fits every frame', () => {
  const set = setOf([
    { leftKnee: at(0, 0), leftAnkle: at(0, 100) },
    { leftKnee: at(50, 20), leftAnkle: at(0, 100) },
  ])
  expect(boxAround(set, [{ start: 0, bottom: 1, end: 1 }])).toEqual({
    left: -5,
    top: -105,
    width: 60,
    height: 110,
  })
  expect(boxAround(set, [])).toEqual({ left: -0.05, top: -0.05, width: 0.1, height: 0.1 })
})
