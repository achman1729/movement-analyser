/**
 * Purpose: Unit tests for barPath.ts.
 * How it works: It makes up a bar that moves over a foot. Runs with `pnpm test`, without a browser.
 */
import { expect, it } from 'vitest'
import type { SetAngles } from './angles'
import { measureBar } from './barPath'

const REP = { start: 1, bottom: 2, end: 4 }

/** A set with a foot that points this way. */
const setOf = (direction: number) => {
  const foot = {
    leftHeel: { x: 0, y: 0, visibility: 1 },
    leftToe: { x: direction * 50, y: 0, visibility: 1 },
  }
  return { side: 'left', joints: Array.from({ length: 6 }, () => foot) } as unknown as SetAngles
}

/** A plate of 90 pixels, so 2 pixels are a centimetre. */
const barAt = (...places: (number | null)[]) => ({
  plate: 90,
  points: places.map((x) => (x === null ? null : { x, y: 0 })),
})

it('finds the furthest the bar moved in the rep, in centimetres', () => {
  const bar = barAt(0, 100, null, 88, 104, 900)
  expect(measureBar(setOf(1), bar, REP)).toEqual({ value: -6, frame: 3 })
  expect(measureBar(setOf(-1), bar, REP)).toEqual({ value: 6, frame: 3 })
})

it('gives nothing when the plate or the foot was hidden', () => {
  expect(measureBar(setOf(1), barAt(0, null, 90, 88, 104), REP)).toBeNull()
  const hidden = { side: 'left', joints: [null, null, null, null, null] } as unknown as SetAngles
  expect(measureBar(hidden, barAt(0, 100, 90, 88, 104), REP)).toBeNull()
})
