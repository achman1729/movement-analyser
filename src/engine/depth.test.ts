/**
 * Purpose: Unit tests for depth.ts.
 * How it works: It judges thighs around both limits. Runs with `pnpm test`, without a browser.
 */
import { expect, it } from 'vitest'
import { judgeDepth, levelOf, limitOf } from './depth'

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

it('asks for more depth with every goal', () => {
  expect(limitOf('chair')).toBeGreaterThan(limitOf('parallel'))
  expect(limitOf('parallel')).toBeGreaterThan(limitOf('deep'))
})

it('names the level a rep reached', () => {
  expect([20, 8, 0, -3].map(levelOf)).toEqual(['chair', 'parallel', 'parallel', 'deep'])
})
