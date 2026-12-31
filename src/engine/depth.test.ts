/**
 * Purpose: Unit tests for depth.ts.
 * How it works: It judges thighs around both limits. Runs with `pnpm test`, without a browser.
 */
import { expect, it } from 'vitest'
import { judgeDepth } from './depth'

it.each([
  [30, 'shallow'],
  [5.1, 'shallow'],
  [5, 'close'],
  [0, 'close'],
  [-4.9, 'close'],
  [-5, 'deep'],
  [-20, 'deep'],
])('calls a thigh at %d degrees %s', (thigh, depth) => {
  expect(judgeDepth(thigh)).toBe(depth)
})
