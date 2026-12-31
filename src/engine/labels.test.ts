/**
 * Purpose: Unit tests for labels.ts.
 * How it works: Runs with `pnpm test`, without a browser.
 */
import { describe, expect, it } from 'vitest'
import {
  addKnee,
  addRep,
  labelsFromJson,
  labelsToJson,
  type KneeLabel,
  type RepLabel,
} from './labels'

const REPS: RepLabel[] = [
  { time: 2, depth: 'deep' },
  { time: 5, depth: 'shallow' },
]

const KNEE: KneeLabel = {
  time: 2,
  hip: { x: 100, y: 500 },
  knee: { x: 300, y: 500 },
  ankle: { x: 250, y: 800 },
}

describe('adding a rep', () => {
  it('keeps the reps in order of time', () => {
    const rep: RepLabel = { time: 3.5, depth: 'deep' }
    expect(addRep(REPS, rep)).toEqual([REPS[0], rep, REPS[1]])
  })

  it('replaces the label of the same rep', () => {
    const changed: RepLabel = { time: 5.2, depth: 'deep' }
    expect(addRep(REPS, changed)).toEqual([REPS[0], changed])
  })
})

describe('adding a measured knee', () => {
  it('replaces only the one in the same frame', () => {
    const next = { ...KNEE, time: 2.033 }
    const again = { ...KNEE, hip: { x: 1, y: 2 } }
    expect(addKnee(addKnee([KNEE], next), again)).toEqual([again, next])
  })
})

describe('saved labels', () => {
  it('come back the same, rounded to a thousandth of a second and a tenth of a pixel', () => {
    const text = labelsToJson('squat-01.mp4', {
      reps: [{ time: 1.23456, depth: 'deep' }, REPS[1]],
      knees: [{ ...KNEE, hip: { x: 100.04, y: 499.96 } }],
    })
    expect(JSON.parse(text)).toMatchObject({ clip: 'squat-01.mp4' })
    expect(labelsFromJson(text)).toEqual({
      reps: [{ time: 1.235, depth: 'deep' }, REPS[1]],
      knees: [KNEE],
    })
  })

  it('still open when they only have two levels', () => {
    const old = {
      format: 'movement-analyser-labels',
      version: 1,
      reps: [
        { time: 2, deep: true },
        { time: 5, deep: false },
      ],
      knees: [KNEE],
    }
    expect(labelsFromJson(JSON.stringify(old))).toEqual({
      reps: [{ time: 2, depth: 'close' }, REPS[1]],
      knees: [KNEE],
    })
  })

  it('refuse other JSON files', () => {
    expect(() => labelsFromJson('{"hello":"world"}')).toThrow('has no labels')
    const newer = '{"format":"movement-analyser-labels","version":3}'
    expect(() => labelsFromJson(newer)).toThrow('has no labels')
  })
})
