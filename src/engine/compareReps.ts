/**
 * Purpose: Compares two groups of reps, such as a set with flat feet and one with raised heels.
 * How it works: For each measurement it takes the middle rep of both groups, so one odd rep changes
 * nothing. Reps always differ a little. So a difference only counts when it's larger than a fixed
 * limit (limits.ts), and larger than how much the reps of each group differ among themselves.
 */
import { measureAngles } from './angles'
import { COMPARE_LIMITS } from './limits'
import { measureReps, type RepMeasures } from './measureReps'
import { median } from './median'
import type { Recording } from './recording'

/** What gets compared, in the order the page shows it. */
export const COMPARED = ['torso', 'thigh', 'shin', 'descent', 'ascent'] as const
export type Compared = (typeof COMPARED)[number]

/** One measurement of a group: its middle rep, and how far its reps usually are from the average. */
export interface Typical {
  middle: number
  spread: number
}

/** One measurement in both groups. */
export interface Change {
  measure: Compared
  before: Typical
  after: Typical
  /** Which way it changed: 1 is up, -1 is down, and 0 is too little to be sure. */
  way: -1 | 0 | 1
}

/** The reps of a past set. None when it's gone, or wasn't filmed from the side. */
export function repsOf(recording: Recording | null, highest: number): RepMeasures[] {
  if (recording?.view !== 'side') return []
  return measureReps(measureAngles(recording.frames, recording.fps), recording.fps, highest)
}

/** Sums up one measurement of a group, or gives null if it was never visible. */
function summarise(reps: RepMeasures[], measure: Compared): Typical | null {
  const values = reps.flatMap(({ [measure]: value }) => (value === null ? [] : [value]))
  const middle = median(values)
  if (middle === undefined) return null
  const mean = (numbers: number[]) => numbers.reduce((sum, n) => sum + n, 0) / numbers.length
  const average = mean(values)
  // The standard deviation.
  return { middle, spread: Math.sqrt(mean(values.map((value) => (value - average) ** 2))) }
}

/** Compares two groups of reps. Leaves out what wasn't visible in one of them. */
export function compareReps(before: RepMeasures[], after: RepMeasures[]): Change[] {
  const isSingle = before.length === 1 || after.length === 1
  return COMPARED.flatMap((measure) => {
    const from = summarise(before, measure)
    const to = summarise(after, measure)
    if (!from || !to) return []
    const isTime = measure === 'descent' || measure === 'ascent'
    const limit =
      (isTime ? COMPARE_LIMITS.time : COMPARE_LIMITS.angle) *
      (isSingle ? COMPARE_LIMITS.singleRep : 1)
    const change = to.middle - from.middle
    const isClear = Math.abs(change) >= Math.max(limit, from.spread, to.spread)
    return [{ measure, before: from, after: to, way: isClear ? (Math.sign(change) as 1 | -1) : 0 }]
  })
}
