/**
 * Purpose: Unit tests for reps.ts.
 * How it works: It makes up sets from a list of hip heights, where the reps are known, and also
 * counts the rep of the drawn squat. Runs with `pnpm test`, without a browser.
 */
import { describe, expect, it } from 'vitest'
import drawnSquat from '/fixtures/drawn-squat-3s.json?raw'
import { measureAngles } from './angles'
import { recordingFromJson } from './recording'
import { findReps } from './reps'
import type { Joint, Skeleton } from './types'

const joint = (x: number, y: number): Joint => ({ x, y, visibility: 0.9 })

/** A lifter whose hip is at these heights above the ankle, one per frame. Null: hip not seen. */
const lifter = (heights: (number | null)[]): Skeleton[] =>
  heights.map((height) => ({
    leftHip: height === null ? undefined : joint(0, 1000 - height),
    leftAnkle: joint(0, 1000),
  }))

const STAND = [100, 100, 100]
const SQUAT = [90, 70, 50, 70, 90]

const count = (heights: (number | null)[]) => findReps(lifter(heights), 'left').length

describe('findReps', () => {
  it('finds the start, the bottom and the end of every rep', () => {
    const set = lifter([...STAND, ...SQUAT, ...STAND, ...SQUAT, ...STAND])
    expect(findReps(set, 'left')).toEqual([
      { start: 2, bottom: 5, end: 8 },
      { start: 10, bottom: 13, end: 16 },
    ])
  })

  it('counts reps without a pause at the top', () => {
    expect(count([100, ...SQUAT, 98, ...SQUAT, 97, ...SQUAT, 100])).toBe(3)
  })

  it('counts a rep once when the hip shakes on the way', () => {
    expect(count([...STAND, 80, 74, 76, 74, 50, 74, 76, 74, 80, ...STAND])).toBe(1)
  })

  it('takes the lowest frame, also when the hip bounces', () => {
    expect(findReps(lifter([100, 70, 55, 60, 50, 70, 100]), 'left')[0].bottom).toBe(4)
  })

  it('finds a shallow rep in a deep set', () => {
    expect(count([...STAND, ...SQUAT, ...STAND, 90, 78, 90, ...STAND])).toBe(2)
  })

  it('ignores the small dips of walking to and from the rack', () => {
    const walk = [100, 94, 99, 93, 100]
    expect(count([...walk, ...SQUAT, ...walk])).toBe(1)
  })

  it('ignores a squat that is cut off by the start or the end of the video', () => {
    expect(count([50, 70, 90, 100, ...SQUAT, 100, 90, 70, 50])).toBe(1)
  })

  it('keeps counting when the hip is hidden at the bottom', () => {
    expect(count([...STAND, 90, 70, null, null, 70, 90, ...STAND, ...SQUAT, ...STAND])).toBe(2)
  })

  it('finds no reps in someone who only stands there', () => {
    expect(count([100, 99, 100, 98, 100])).toBe(0)
  })

  it('finds no reps without the hip or without the ankle', () => {
    expect(count([null, null])).toBe(0)
    expect(findReps([null], 'left')).toEqual([])
    expect(findReps([{ leftHip: joint(0, 0) }, { leftHip: joint(0, 90) }], 'left')).toEqual([])
  })

  it('finds the one rep of the drawn squat, with its bottom at 1.5 seconds', () => {
    const { frames, fps } = recordingFromJson(drawnSquat)
    const { joints, side } = measureAngles(frames, fps)
    const reps = findReps(joints, side)
    expect(reps).toHaveLength(1)
    expect(Math.abs(reps[0].bottom / fps - 1.5)).toBeLessThan(0.05)
  })
})
