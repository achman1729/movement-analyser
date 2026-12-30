/**
 * Purpose: Unit tests for spread.ts.
 * How it works: Runs with `pnpm test`, without a browser.
 */
import { expect, it } from 'vitest'
import { spread } from './spread'

it('gives the average, the 95% mark and the longest', () => {
  // 1 to 100, back to front, to see that the order doesn't matter.
  const values = Array.from({ length: 100 }, (_, index) => 100 - index)
  expect(spread(values)).toEqual({ average: 50.5, p95: 95, longest: 100 })
})

it('rounds to a tenth', () => {
  expect(spread([1.234])).toEqual({ average: 1.2, p95: 1.2, longest: 1.2 })
})

it('gives zeros for an empty list', () => {
  expect(spread([])).toEqual({ average: 0, p95: 0, longest: 0 })
})
