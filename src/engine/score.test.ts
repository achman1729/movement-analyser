/**
 * Purpose: Unit tests for score.ts.
 * How it works: It scores the drawn squat, which has one rep with its bottom at 1.5 seconds, against
 * right and wrong labels. Runs with `pnpm test`, without a browser.
 */
import { describe, expect, it } from 'vitest'
import drawnSquat from '/fixtures/drawn-squat-3s.json?raw'
import type { KneeLabel, RepLabel } from './labels'
import { recordingFromJson, type Recording } from './recording'
import { scoreClip } from './score'
import type { JointName, Skeleton } from './types'

const recording = recordingFromJson(drawnSquat)
const score = (reps: RepLabel[], knees: KneeLabel[] = [], clip = recording) =>
  scoreClip(clip, { reps, knees })

/** The same clip, but without these joints. */
function without(...names: JointName[]): Recording {
  const hide = (skeleton: Skeleton | null) =>
    skeleton && { ...skeleton, ...Object.fromEntries(names.map((name) => [name, undefined])) }
  return { ...recording, frames: recording.frames.map(hide) }
}

/** A knee measured as a right angle. */
const rightAngle: KneeLabel = {
  time: 1.51,
  hip: { x: 0, y: 100 },
  knee: { x: 100, y: 100 },
  ankle: { x: 100, y: 200 },
}

describe('scoreClip', () => {
  it('is all right when the labels agree', () => {
    expect(score([{ time: 1.5, depth: 'close' }])).toEqual({
      found: 1,
      marked: 1,
      repsRight: true,
      depthRight: 1,
      depthKnown: 1,
      kneeErrors: [],
    })
  })

  it('sees a different verdict on the depth', () => {
    expect(score([{ time: 1.5, depth: 'deep' }])).toMatchObject({ depthRight: 0, depthKnown: 1 })
  })

  it('sees a rep that the app missed, or found for nothing', () => {
    expect(score([])).toMatchObject({ found: 1, marked: 0, repsRight: false })
    // The right number of reps, but not at the right moment.
    expect(score([{ time: 0, depth: 'close' }])).toMatchObject({ repsRight: false, depthKnown: 0 })
    // Two marks in one rep: the second one belongs to a rep that wasn't found.
    const twice = [1.2, 1.8].map((time): RepLabel => ({ time, depth: 'close' }))
    expect(score(twice)).toMatchObject({ marked: 2, repsRight: false, depthKnown: 1 })
  })

  it('leaves out the depth when the knee is hidden', () => {
    const hidden = without('leftKnee', 'rightKnee')
    const result = score([{ time: 1.5, depth: 'close' }], [rightAngle], hidden)
    expect(result).toMatchObject({ repsRight: true, depthKnown: 0, kneeErrors: [] })
  })

  it('compares the knee with your own angle', () => {
    const { kneeErrors } = score([], [rightAngle])
    // The app sees 57 degrees there.
    expect(kneeErrors.map(Math.round)).toEqual([-33])
  })
})
