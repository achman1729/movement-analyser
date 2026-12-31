/**
 * Purpose: Unit tests for placePoints.ts.
 * How it works: Runs with `pnpm test`, without a browser.
 */
import { expect, it } from 'vitest'
import { movePoint, pressAt } from './placePoints'

const HIP = { x: 100, y: 500 }
const KNEE = { x: 300, y: 500 }
const ANKLE = { x: 250, y: 800 }

it('puts down three points', () => {
  expect(pressAt([], HIP)).toEqual({ points: [HIP], held: 0 })
  expect(pressAt([HIP, KNEE], ANKLE)).toEqual({ points: [HIP, KNEE, ANKLE], held: 2 })
})

it('then takes hold of the nearest point, and leaves it where it is', () => {
  const points = [HIP, KNEE, ANKLE]
  expect(pressAt(points, { x: 330, y: 560 })).toEqual({ points, held: 1 })
})

it('moves only the held point', () => {
  const placed = movePoint({ points: [HIP, KNEE], held: 1 }, -10, 5)
  expect(placed).toEqual({ points: [HIP, { x: 290, y: 505 }], held: 1 })
})
