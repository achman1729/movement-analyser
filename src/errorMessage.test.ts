/**
 * Purpose: Unit tests for errorMessage.ts.
 * How it works: It passes in a real error and a plain text. Runs with `pnpm test`, without a browser.
 */
import { expect, it } from 'vitest'
import { errorMessage } from './errorMessage'

it('takes the message out of an error', () => {
  expect(errorMessage(new Error('model failed'))).toBe('model failed')
})

it('turns anything else into text', () => {
  expect(errorMessage('no memory')).toBe('no memory')
})
