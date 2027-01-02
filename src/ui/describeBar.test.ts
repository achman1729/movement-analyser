/**
 * Purpose: Unit tests for describeBar.ts.
 * How it works: Runs with `pnpm test`, without a browser.
 */
import { expect, it } from 'vitest'
import { describeBar, describeDrift, momentOf } from './describeBar'

const drift = (value: number) => ({ value, frame: 0 })

it('says how far the bar went in a rep', () => {
  expect(describeDrift(drift(3.6))).toBe('4 cm forward')
  expect(describeDrift(drift(-2))).toBe('2 cm back')
  expect(describeDrift(drift(0.3))).toBe('straight')
  expect(describeDrift(null)).toBe('not visible')
})

it('sums up the set', () => {
  expect(describeBar([drift(3), null, drift(-5.2)])).toBe(
    'The bar moved up to 5 cm forward or back.',
  )
  expect(describeBar([drift(0.2)])).toBe('The bar went straight down and up.')
  expect(describeBar([null])).toBe('The plate was hidden at the start of every rep.')
})

it('knows which frame to look at', () => {
  const rep = { start: 1, bottom: 5, end: 9 }
  expect(momentOf({ value: 1, frame: 7 }, rep)).toBe(7)
  expect(momentOf(null, rep)).toBe(5)
})
