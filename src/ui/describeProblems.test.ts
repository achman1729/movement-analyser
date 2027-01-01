/**
 * Purpose: Unit tests for describeProblems.ts.
 * How it works: Runs with `pnpm test`, without a browser.
 */
import { expect, it } from 'vitest'
import { describeProblems } from './describeProblems'

it('has a sentence for each problem', () => {
  expect(describeProblems({ wrongView: false, turned: false, hidden: [] })).toEqual([])
  expect(describeProblems({ wrongView: true, turned: false, hidden: [] })).toHaveLength(1)
  const texts = describeProblems({ wrongView: false, turned: true, hidden: ['knee', 'heel'] })
  expect(texts).toEqual([
    expect.stringContaining('straight from the side'),
    expect.stringContaining('knee, heel'),
  ])
})
