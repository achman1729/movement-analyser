/**
 * Purpose: Every limit that decides what the app says about a squat or a video, in one place.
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
  /**
   * How many degrees above your own depth a rep may stop. In 22 squats of one clip, the depth varied
   * by about 2° from rep to rep.
   */
  ownMargin: 5,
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

/** And the limits for calling a lift deep enough by the rule of powerlifting. */
export const LIFT_LIMITS = {
  /**
   * How many degrees the angle of the thigh may be off. Closer to the limit than this is too close to
   * call. It's a guess, from a knee angle that was up to 3.6° off in a check by hand.
   */
  doubt: 4,
  /** A clip whose lowest moment has the thigh above this shows somebody standing, and not a squat. */
  standing: 60,
}

/**
 * From when a difference between two sets counts, and isn't just the way every rep differs a bit from
 * the next. In 22 squats of one clip, the angles varied by about 2° and the times by 0.05 s.
 */
export const COMPARE_LIMITS = {
  /** In degrees, between the middle reps of two sets. */
  angle: 3,
  /** In seconds. */
  time: 0.2,
  /** A single rep can be off by more than the middle one of a set, so there it takes this much more. */
  singleRep: 1.5,
}

/** And the limits that decide whether a video is good enough to trust its numbers. */
export const CLIP_LIMITS = {
  /**
   * How far apart the shoulders may look, as part of the torso's length. Straight from the side one
   * hides the other: 0.12 in the first clip. 0.3 means that the camera stood about 20° off.
   */
  shoulderWidth: 0.3,
  /** In this part of the frames a joint may be hidden. Short gaps are already filled in. */
  hidden: 0.1,
}
