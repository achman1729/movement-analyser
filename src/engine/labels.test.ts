/**
 * Purpose: Unit tests for labels.ts.
 * How it works: Runs with `pnpm test`, without a browser.
 */
import { describe, expect, it } from 'vitest'
import { addRep, labelsFromJson, labelsToJson, type RepLabel } from './labels'

const REPS: RepLabel[] = [
  { time: 2, deep: true },
  { time: 5, deep: false },
]

describe('adding a rep', () => {
  it('keeps the reps in order of time', () => {
    const rep = { time: 3.5, deep: true }
    expect(addRep(REPS, rep)).toEqual([REPS[0], rep, REPS[1]])
  })

  it('replaces the label of the same rep', () => {
    const changed = { time: 5.2, deep: true }
    expect(addRep(REPS, changed)).toEqual([REPS[0], changed])
  })
})

describe('saved labels', () => {
  it('come back the same, rounded to a thousandth of a second', () => {
    const text = labelsToJson('squat-01.mp4', { reps: [{ time: 1.23456, deep: true }, REPS[1]] })
    expect(JSON.parse(text)).toMatchObject({ clip: 'squat-01.mp4' })
    expect(labelsFromJson(text)).toEqual({ reps: [{ time: 1.235, deep: true }, REPS[1]] })
  })

  it('refuse other JSON files', () => {
    expect(() => labelsFromJson('{"hello":"world"}')).toThrow('has no labels')
  })
})
