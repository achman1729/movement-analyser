/**
 * Purpose: Unit tests for depth.ts.
 * How it works: It judges thighs around both limits. Runs with `pnpm test`, without a browser.
 */
import { expect, it } from 'vitest'
import { isSquat, judgeDepth } from './depth'

it.each([
  [30, 'shallow'],
  [8.1, 'shallow'],
  [8, 'close'],
  [0, 'close'],
  [-0.4, 'close'],
  [-0.5, 'deep'],
  [-20, 'deep'],
])('calls a thigh at %d degrees %s', (thigh, depth) => {
  expect(judgeDepth(thigh)).toBe(depth)
})

it('only counts a squat from halfway down', () => {
  expect(isSquat(33)).toBe(true)
  expect(isSquat(33.1)).toBe(false)
})
