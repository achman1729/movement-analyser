/**
 * Purpose: Unit tests for median.ts.
 * How it works: Runs with `pnpm test`, without a browser.
 */
import { expect, it } from 'vitest'
import { median } from './median'

it('takes the number in the middle, whatever the order', () => {
  expect(median([900, 1, 2])).toBe(2)
  expect(median([3, 1])).toBe(3)
  expect(median([])).toBeUndefined()
})
