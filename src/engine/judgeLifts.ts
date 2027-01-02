/**
 * Purpose: Answers whether a squat was deep enough by the rule of powerlifting, also for old videos.
 * How it works: It compares the thigh at the bottom with the limit in limits.ts. Near that limit it
 * doesn't choose, because the app can be a few degrees off. Old clips are often cut short, so they
 * start or end in the middle of the squat and have no whole rep. Then it takes the lowest moment.
 */
import type { SetAngles } from './angles'
import { LIFT_LIMITS, SQUAT_LIMITS } from './limits'
import type { RepMeasures } from './measureReps'

/** Deep enough, too close to call, or not deep enough. In the order the page shows them. */
export const VERDICTS = ['yes', 'unsure', 'no'] as const
export type Verdict = (typeof VERDICTS)[number]

/** One squat, and what the app says about it. */
export interface Lift {
  /** Which rep of the set, counted from 0. Null for a clip without a whole rep. */
  rep: number | null
  /** The lowest frame. */
  frame: number
  /** The angle of the thigh there, in degrees above level. */
  thigh: number
  verdict: Verdict
}

/** What the app says about a thigh at the bottom. */
function judge(thigh: number): Verdict {
  if (thigh <= SQUAT_LIMITS.deepEnough - LIFT_LIMITS.doubt) return 'yes'
  return thigh <= SQUAT_LIMITS.deepEnough + LIFT_LIMITS.doubt ? 'unsure' : 'no'
}

/** The frame with the lowest hip, or -1. The first and last frame don't count: it may go lower. */
function lowestFrame({ joints, side }: SetAngles): number {
  let lowest = -1
  let lowestY = -Infinity
  joints.forEach((skeleton, frame) => {
    // y runs down, so the lowest hip has the largest y.
    const y = skeleton?.[`${side}Hip` as const]?.y
    if (y === undefined || y <= lowestY) return
    lowest = frame
    lowestY = y
  })
  return lowest === 0 || lowest === joints.length - 1 ? -1 : lowest
}

/** Judges every rep of a set. Without any whole rep, it judges the lowest moment of the clip. */
export function judgeLifts(set: SetAngles, reps: RepMeasures[]): Lift[] {
  if (reps.length > 0) {
    return reps.flatMap(({ thigh, bottom }, rep) =>
      thigh === null ? [] : [{ rep, frame: bottom, thigh, verdict: judge(thigh) }],
    )
  }
  const frame = lowestFrame(set)
  const thigh = set.angles.thigh[frame] ?? null
  if (thigh === null || thigh > LIFT_LIMITS.standing) return []
  return [{ rep: null, frame, thigh, verdict: judge(thigh) }]
}

/** The deepest of them. There has to be at least one. */
export const deepestLift = (lifts: Lift[]): Lift => lifts.toSorted((a, b) => a.thigh - b.thigh)[0]
