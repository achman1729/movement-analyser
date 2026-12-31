/**
 * Purpose: Corrects the knee angle, because the pose model sees a bent knee as straighter than it is.
 * How it works: The angles from the model were compared with angles measured by hand on the same
 * frames of a real set. They agree when standing, and the more the knee bends, the more the model
 * is off, up to a right angle. From there on the difference stays about the same.
 */

/**
 * How many degrees the model is too high at a right angle and below. Found with 9 frames of one
 * side-view set, "full" model: 3 squats, each standing, halfway and at the bottom.
 */
export const KNEE_OFFSET = 5.7

/** The knee angle, corrected. A straight knee (180) stays the same. */
export function correctKnee(angle: number): number {
  // 0 for a straight knee, 1 for a right angle or less.
  const bend = Math.min(1, (180 - angle) / 90)
  return Math.max(0, angle - KNEE_OFFSET * bend)
}
