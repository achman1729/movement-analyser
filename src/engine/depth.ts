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

/** Whether the thigh got at least halfway down. */
export const isSquat = (thigh: number) => thigh <= SQUAT_LIMITS.halfway

/** The depth of a rep, from the angle of the thigh in its lowest frame. */
export function judgeDepth(thigh: number): Depth {
  if (thigh <= SQUAT_LIMITS.deepEnough) return 'deep'
  return thigh <= SQUAT_LIMITS.closeEnough ? 'close' : 'shallow'
}
