/**
 * Purpose: The three levels of depth for a squat, and which of them the app gives to a rep.
 * How it works: The app knows the angle of the line from hip to knee. The rule of powerlifting is
 * about the top of the thigh instead. A thigh is thicker at the hip than at the knee, so that line
 * has to go a bit below level before the top of the thigh does. The limits come from 22 reps of one
 * clip, judged by eye. That is little, so check them again when more clips are labelled.
 */
import { SQUAT_LIMITS } from './limits'

/**
 * - shallow: past halfway down, but not yet close enough.
 * - close: the thigh is parallel to the ground.
 * - deep: the top of the thigh at the hip is lower than the top of the knee, as in competitions.
 */
export type Depth = 'shallow' | 'close' | 'deep'

/** The levels in order of depth, with what the page calls them. */
export const DEPTHS: [Depth, string][] = [
  ['shallow', 'Too shallow'],
  ['close', 'Close enough'],
  ['deep', 'Deep enough'],
]

/** The depth of a rep, from the angle of the thigh in its lowest frame. */
export function judgeDepth(thigh: number): Depth {
  if (thigh <= SQUAT_LIMITS.deepEnough) return 'deep'
  return thigh <= SQUAT_LIMITS.closeEnough ? 'close' : 'shallow'
}

/**
 * How deep you want to squat. Not everyone can reach parallel, and sitting down to a chair and
 * standing up again is a proper squat too. So a rep is only too shallow for your own goal.
 */
export type DepthGoal = 'chair' | 'parallel' | 'deep'

/** The goals from high to low, with what the page calls them. */
export const DEPTH_GOALS: [DepthGoal, string][] = [
  ['chair', 'Chair height'],
  ['parallel', 'Parallel'],
  ['deep', 'Below parallel'],
]

/** What to judge a squat by: one of the goals, or your own depth from the mobility check. */
export type DepthTarget = DepthGoal | 'own'

export const DEPTH_TARGETS: [DepthTarget, string][] = [['own', 'My own depth'], ...DEPTH_GOALS]

/** The highest angle of the thigh that still reaches each goal. */
const GOAL_LIMITS: Record<DepthGoal, number> = {
  chair: SQUAT_LIMITS.halfway,
  parallel: SQUAT_LIMITS.closeEnough,
  deep: SQUAT_LIMITS.deepEnough,
}

/** The highest angle of the thigh that still counts for a goal. Deeper is always fine. */
export const limitOf = (goal: DepthGoal) => GOAL_LIMITS[goal]

/** The lowest goal that a rep reached, or chair height if it reached none. */
export function levelOf(thigh: number): DepthGoal {
  if (thigh <= GOAL_LIMITS.deep) return 'deep'
  return thigh <= GOAL_LIMITS.parallel ? 'parallel' : 'chair'
}
