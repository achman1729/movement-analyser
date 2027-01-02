/**
 * Purpose: Unit tests for measureReps.ts.
 * How it works: It makes up one squat of 13 frames, where every answer is known, and also measures
 * the rep of the drawn squat. Runs with `pnpm test`, without a browser.
 */
import { describe, expect, it } from 'vitest'
import drawnSquat from '/fixtures/drawn-squat-3s.json?raw'
import { measureAngles, type SetAngles } from './angles'
import { measureReps } from './measureReps'
import { recordingFromJson } from './recording'
import type { Joint, Skeleton } from './types'

const joint = (x: number, y: number): Joint => ({ x, y, visibility: 0.9 })

/** The height of the hip in each frame: 2 of standing, 3 down, 3 at the bottom, 3 up, 2 standing. */
const HEIGHTS = [100, 100, 90, 70, 60, 41, 40, 41, 60, 80, 99, 100, 100]
/** Where the shoulder is. The foot is 20 long, so 5 is a quarter of it. */
const SHOULDERS = [0, 0, 1, 2, 4, 5, 4, 2, 0, -2, -3, 0, 0]

/** The squat above. Pass direction -1 for a lifter who faces left. */
const squat = (direction = 1): Skeleton[] =>
  HEIGHTS.map((height, frame) => ({
    leftShoulder: joint(direction * SHOULDERS[frame], 900 - height),
    leftHip: joint(0, 1000 - height),
    leftAnkle: joint(0, 1000),
    leftHeel: joint(direction * -5, 1010),
    leftToe: joint(direction * 15, 1010),
  }))

/** One number per frame, so it's clear which frame a result comes from. */
const count = HEIGHTS.map((_, frame) => frame)

const setOf = (joints: Skeleton[], torso: (number | null)[] = count): SetAngles => ({
  side: 'left',
  joints,
  angles: { knee: count, hip: count, thigh: count.map((n) => -n), torso, shin: count },
})

describe('measureReps', () => {
  it('uses the bar itself once it was followed', () => {
    const points = HEIGHTS.map((height, frame) => ({ x: frame === 7 ? -6 : 0, y: height }))
    points[5] = null as never
    const [rep] = measureReps(setOf(squat()), 10, undefined, { plate: 40, points })
    expect(rep.drift).toEqual({ value: -0.3, frame: 7 })
  })

  it('measures one rep', () => {
    const reps = measureReps(setOf(squat()), 10)
    expect(reps).toEqual([
      {
        start: 1,
        bottom: 6,
        end: 10,
        knee: 6,
        thigh: -6,
        shin: 6,
        torso: 10,
        descent: 0.4,
        pause: 0.2,
        ascent: 0.3,
        drift: { value: 0.25, frame: 5 },
        heelRise: { value: expect.closeTo(0), frame: 1 },
        leanGrowth: { value: 1, frame: 8 },
      },
    ])
  })

  it('leaves out a dip that stops above halfway', () => {
    const set = setOf(squat())
    const thighs = (thigh: number | null) => ({
      ...set,
      angles: { ...set.angles, thigh: HEIGHTS.map(() => thigh) },
    })
    expect(measureReps(thighs(33.1), 10)).toEqual([])
    expect(measureReps(thighs(33), 10)).toHaveLength(1)
    // Unless that's as deep as someone can go.
    expect(measureReps(thighs(50), 10, 55)).toHaveLength(1)
    expect(measureReps(thighs(null), 10)).toHaveLength(1)
  })

  it('calls forward the same for someone facing left', () => {
    expect(measureReps(setOf(squat(-1)), 10)[0].drift!.value).toBe(0.25)
  })

  it('gives a drift below 0 when the bar goes back the most', () => {
    const joints = squat().map((skeleton, frame) =>
      frame === 8 ? { ...skeleton, leftShoulder: joint(-10, 840) } : skeleton,
    )
    expect(measureReps(setOf(joints), 10)[0].drift).toEqual({ value: -0.5, frame: 8 })
  })

  it('gives null for what it cannot see', () => {
    const none = HEIGHTS.map(() => null)
    const noFeet = squat().map((skeleton) => ({ ...skeleton, leftToe: undefined }))
    expect(measureReps(setOf(noFeet, none), 10)[0]).toMatchObject({
      torso: null,
      drift: null,
      heelRise: null,
      leanGrowth: null,
    })
    // One frame without anybody in it doesn't matter.
    const joints = squat().map((skeleton, frame) => (frame === 4 ? null : skeleton))
    expect(measureReps({ ...setOf(squat()), joints }, 10)[0].drift).toEqual({
      value: 0.25,
      frame: 5,
    })
    const noShoulders = squat().map((skeleton) => ({ ...skeleton, leftShoulder: undefined }))
    expect(measureReps(setOf(noShoulders), 10)[0].drift).toBeNull()
  })

  it('sees the heel come up, and the torso tip forward on the way up', () => {
    const joints = squat().map((skeleton, frame) =>
      frame === 4 ? { ...skeleton, leftHeel: joint(-5, 1007) } : skeleton,
    )
    const torso = HEIGHTS.map((_, frame) => (frame === 8 ? 45 : 30))
    expect(measureReps(setOf(joints, torso), 10)[0]).toMatchObject({
      heelRise: { value: 0.15, frame: 4 },
      leanGrowth: { value: 15, frame: 8 },
    })
  })

  it('skips a frame where the torso is hidden', () => {
    const torso = HEIGHTS.map((_, frame) => (frame === 8 ? null : 30))
    expect(measureReps(setOf(squat(), torso), 10)[0].leanGrowth).toEqual({ value: 0, frame: 7 })
  })

  it('ends the pause where the hip is hidden', () => {
    const joints = squat().map((skeleton, frame) =>
      frame === 7 ? { ...skeleton, leftHip: undefined } : skeleton,
    )
    expect(measureReps(setOf(joints), 10)[0]).toMatchObject({ pause: 0.1, ascent: 0.4 })
  })

  it('measures the drawn squat', () => {
    const { frames, fps } = recordingFromJson(drawnSquat)
    const [rep] = measureReps(measureAngles(frames, fps), fps)
    expect(Math.round(rep.thigh!)).toBe(-3)
    expect(rep.descent + rep.pause + rep.ascent).toBeCloseTo((rep.end - rep.start) / fps)
    expect(Math.abs(rep.descent - rep.ascent)).toBeLessThan(0.2)
  })
})
