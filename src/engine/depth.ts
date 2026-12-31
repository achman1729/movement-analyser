/**
 * Purpose: The three levels of depth for a squat, and which of them the app gives to a rep.
 * How it works: The app knows the angle of the line from hip to knee. The rule of powerlifting is
 * about the top of the thigh instead. A thigh is thicker at the hip than at the knee, so that line
 * has to go a bit below level before the top of the thigh does. The two limits are first guesses,
 * until there are enough reps that you judged yourself.
 */

/**
 * - shallow: the hip is clearly higher than the knee.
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

/** Up to this many degrees above level, a thigh counts as parallel. */
const CLOSE_LIMIT = 5
/** From this many degrees on, below level, the top of the thigh is lower than the knee. */
const DEEP_LIMIT = -5

/** The depth of a rep, from the angle of the thigh in its lowest frame. */
export function judgeDepth(thigh: number): Depth {
  if (thigh <= DEEP_LIMIT) return 'deep'
  return thigh <= CLOSE_LIMIT ? 'close' : 'shallow'
}
