/**
 * Purpose: Every limit that decides what the app says about a squat, in one place.
 * How it works: The checks read their limits from here, so tuning one only changes a number. Almost
 * all of them come from one clip or are a first guess. That's why the page calls the checks a trial.
 */
export const SQUAT_LIMITS = {
  /**
   * The angle of the thigh halfway down, in degrees above level. A dip that stops above it isn't a
   * squat. In the three frames that were picked as halfway by eye, the app measured 30° to 33°.
   */
  halfway: 33,
  /**
   * Up to this many degrees above level, a thigh counts as parallel. Reps up to 6° were judged close
   * enough. None were too shallow, so where that starts is still a guess.
   */
  closeEnough: 8,
  /** From here down, the top of the thigh is lower than the knee: -1.0° was judged deep, 0.2° not. */
  deepEnough: -0.5,
  /** How many degrees higher than the deepest rep of the set a thigh may stop. */
  depthSpread: 8,
  /** How many degrees the torso may tip forward at the start of the way up. */
  leanGrowth: 10,
  /** How far the bar may move forward or back, as part of the foot's length. */
  drift: 0.35,
  /** How far the heel may come up, as part of the foot's length. */
  heelRise: 0.1,
  /** How many times longer than in the first rep the way up may take. */
  slower: 1.4,
}
