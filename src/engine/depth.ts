/**
 * Purpose: The three levels of depth for a squat, and which of them the app gives to a rep.
 * How it works: The app knows the angle of the line from hip to knee. The rule of powerlifting is
 * about the top of the thigh instead. A thigh is thicker at the hip than at the knee, so that line
 * has to go a bit below level before the top of the thigh does. The limits come from 22 reps of one
 * clip, judged by eye. That is little, so check them again when more clips are labelled.
 */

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

/**
 * Up to this many degrees above level, a thigh counts as parallel. Reps up to 6° were judged close
 * enough. None were too shallow, so where that starts is still a guess.
 */
const CLOSE_LIMIT = 8
/** From here down, the top of the thigh is lower than the knee: -1.0° was judged deep, 0.2° not. */
const DEEP_LIMIT = -0.5

/**
 * The angle of the thigh halfway down. A dip that stops above it isn't a squat. In the three frames
 * that were picked as halfway by eye, the app measured 30° to 33°.
 */
const HALFWAY = 33

/** Whether the thigh got at least halfway down. */
export const isSquat = (thigh: number) => thigh <= HALFWAY

/** The depth of a rep, from the angle of the thigh in its lowest frame. */
export function judgeDepth(thigh: number): Depth {
  if (thigh <= DEEP_LIMIT) return 'deep'
  return thigh <= CLOSE_LIMIT ? 'close' : 'shallow'
}
