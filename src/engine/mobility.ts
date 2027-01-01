/**
 * Purpose: The mobility check: how deep you can squat, so that a set is judged by your own body.
 * How it works: You film a few slow squats, as deep as is comfortable. The one in the middle is your
 * own depth. From then on, a rep only has to get close to that. It says nothing about why you stop
 * there, and it isn't a medical test.
 */
import { SQUAT_LIMITS } from './limits'
import type { RepMeasures } from './measureReps'
import { median } from './median'

/** What a mobility check found. */
export interface Mobility {
  /** Your own depth: the angle of the thigh in degrees above level, below 0 when deeper. */
  thigh: number
  /** How many squats it comes from. */
  squats: number
  /** How many degrees the deepest and the highest of them are apart. */
  spread: number
  /** In how many of them the heels came up. That can make the depth look better than it is. */
  heelsUp: number
  /** The day of the check, such as "2027-01-01". */
  date: string
}

/** Reads your own depth from a video of slow squats, or null if it shows none. */
export function measureMobility(reps: RepMeasures[], date: string): Mobility | null {
  const thighs = reps.flatMap(({ thigh }) => (thigh === null ? [] : [thigh]))
  const thigh = median(thighs)
  if (thigh === undefined) return null
  return {
    thigh,
    squats: thighs.length,
    spread: Math.max(...thighs) - Math.min(...thighs),
    heelsUp: reps.filter(({ heelRise }) => heelRise && heelRise.value > SQUAT_LIMITS.heelRise)
      .length,
    date,
  }
}

/** The highest angle of the thigh that counts, for your own depth. Parallel is always enough. */
export const ownLimit = ({ thigh }: Mobility) =>
  Math.max(thigh + SQUAT_LIMITS.ownMargin, SQUAT_LIMITS.closeEnough)
