/**
 * Purpose: Unit tests for placePoints.ts.
 * How it works: Runs with `pnpm test`, without a browser.
 */
import { expect, it } from 'vitest'
import {
  describeAngle,
  describePlate,
  movePoint,
  plateWidth,
  pressAt,
  TOO_CLOSE,
} from './placePoints'

const HIP = { x: 100, y: 500 }
const KNEE = { x: 300, y: 500 }
const ANKLE = { x: 250, y: 800 }

it('puts down three points', () => {
  expect(pressAt([], HIP, 3)).toEqual({ points: [HIP], held: 0 })
  expect(pressAt([HIP, KNEE], ANKLE, 3)).toEqual({ points: [HIP, KNEE, ANKLE], held: 2 })
})

it('then takes hold of the nearest point, and leaves it where it is', () => {
  const points = [HIP, KNEE, ANKLE]
  expect(pressAt(points, { x: 330, y: 560 }, 3)).toEqual({ points, held: 1 })
})

it('moves only the held point', () => {
  const placed = movePoint({ points: [HIP, KNEE], held: 1 }, -10, 5)
  expect(placed).toEqual({ points: [HIP, { x: 290, y: 505 }], held: 1 })
})

it('says what three joints measure', () => {
  expect(
    describeAngle([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
    ]),
  ).toBe('Keep 90°')
  expect(describeAngle([HIP, KNEE, KNEE])).toBe(TOO_CLOSE)
})

it('says whether a plate is large enough to follow', () => {
  const plate = [HIP, { x: 130, y: 540 }]
  expect(plateWidth(plate)).toBe(100)
  expect(describePlate(plate)).toBe('Follow this plate')
  expect(describePlate([HIP, { x: 104, y: 500 }])).toBe(TOO_CLOSE)
})
