/**
 * Purpose: Unit test for describePastSet.ts.
 * How it works: It picks the language, because that differs per device. Runs with `pnpm test`.
 */
import { expect, it } from 'vitest'
import { describeDate, describeKept } from './describePastSet'

it('writes the date and the time', () => {
  const afternoon = new Date(2027, 0, 1, 16, 30).getTime()
  expect(describeDate([afternoon, 'squat.mp4'], 'en-GB')).toBe('1 Jan 2027, 16:30')
})

it('says whether the set was kept', () => {
  expect(describeKept(true)).toContain('in your past sets')
  expect(describeKept(false)).toContain('could not keep')
})
