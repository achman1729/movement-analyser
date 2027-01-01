/**
 * Purpose: The checks of the squat: what the app points out about each rep.
 * How it works: Every check is a small function that looks at the measurements of one rep, and gives
 * the frame where it went wrong, or null when all is well. The limits are in limits.ts. Something
 * that couldn't be seen is never pointed out.
 */
import { judgeDepth } from './depth'
import { SQUAT_LIMITS } from './limits'
import type { Peak, RepMeasures } from './measureReps'

/** The six checks, in the order the page shows them. */
export const CHECK_NAMES = ['shallow', 'uneven', 'hipsFirst', 'drift', 'heels', 'slower'] as const
export type CheckName = (typeof CHECK_NAMES)[number]

/** Something that was wrong in a rep. */
export interface Flag {
  check: CheckName
  /** Which rep of the set, counted from 0. */
  rep: number
  /** The frame to look at. */
  frame: number
}

/** The frame of a peak that went over its limit, in either direction. */
const over = (peak: Peak | null, limit: number) =>
  peak && Math.abs(peak.value) > limit ? peak.frame : null

/** For each check, where a rep went wrong. Some compare it with the other reps of the set. */
const CHECKS: Record<CheckName, (rep: RepMeasures, reps: RepMeasures[]) => number | null> = {
  shallow: ({ thigh, bottom }) =>
    thigh !== null && judgeDepth(thigh) === 'shallow' ? bottom : null,
  uneven: ({ thigh, bottom }, reps) => {
    const deepest = Math.min(...reps.flatMap((rep) => (rep.thigh === null ? [] : [rep.thigh])))
    return thigh !== null && thigh - deepest > SQUAT_LIMITS.depthSpread ? bottom : null
  },
  hipsFirst: ({ leanGrowth }) => over(leanGrowth, SQUAT_LIMITS.leanGrowth),
  drift: ({ drift }) => over(drift, SQUAT_LIMITS.drift),
  heels: ({ heelRise }) => over(heelRise, SQUAT_LIMITS.heelRise),
  slower: ({ ascent, bottom }, [first]) =>
    ascent > SQUAT_LIMITS.slower * first.ascent ? bottom : null,
}

/**
 * Runs the checks on every rep of a set, in order of the reps. Without a bar, where the shoulders go
 * says nothing about the squat, so then it leaves out the drift.
 */
export function checkReps(reps: RepMeasures[], hasBar: boolean): Flag[] {
  const checks = CHECK_NAMES.filter((check) => hasBar || check !== 'drift')
  return reps.flatMap((measures, rep) =>
    checks.flatMap((check) => {
      const frame = CHECKS[check](measures, reps)
      return frame === null ? [] : [{ check, rep, frame }]
    }),
  )
}
