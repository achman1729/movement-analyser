/**
 * Purpose: Measures every rep of a set: how deep it went, how long each part took, how far the torso
 * leaned and how far the bar drifted.
 * How it works: findReps says where a rep starts, where it's lowest and where it ends. This reads the
 * angles and the joints between those frames. There is no bar in the joints, so the shoulder stands
 * in for it, because the bar rests there.
 */
import type { SetAngles } from './angles'
import { isSquat } from './depth'
import { findReps, type Rep } from './reps'

/** Everything measured in one rep. Null where a joint couldn't be seen. */
export interface RepMeasures extends Rep {
  /** The angles in the lowest frame. The thigh is below 0 when the hip is lower than the knee. */
  knee: number | null
  thigh: number | null
  /** How far the torso leaned forward at most. */
  torso: number | null
  /** How long it took to go down, to stay at the bottom and to come up, in seconds. */
  descent: number
  pause: number
  ascent: number
  /**
   * The furthest the bar moved away from where it was at the start, as part of the foot's length.
   * Above 0 is forward, and below 0 is back.
   */
  drift: number | null
}

/** This close to the lowest point, as part of the rep's depth, still counts as the bottom. */
const BOTTOM = 0.03

/** The number in the middle, so one odd frame changes nothing. */
const median = (values: number[]) => values.toSorted((a, b) => a - b)[values.length >> 1]

/** The first and the last frame at the bottom of the rep. */
function findPause({ joints, side }: SetAngles, { start, bottom, end }: Rep): [number, number] {
  const hip = `${side}Hip` as const
  // y runs down, so the lowest hip has the largest y. The hip was seen in all three frames.
  const lowest = joints[bottom]![hip]!.y
  const top = Math.max(joints[start]![hip]!.y, joints[end]![hip]!.y)
  const isLow = (frame: number) => {
    const y = joints[frame]?.[hip]?.y
    return y !== undefined && lowest - y <= BOTTOM * (lowest - top)
  }
  let from = bottom
  let to = bottom
  while (isLow(from - 1)) from--
  while (isLow(to + 1)) to++
  return [from, to]
}

/** How far the shoulder moved forward or back at most, as part of the foot's length. */
function findDrift({ joints, side }: SetAngles, { start, end }: Rep): number | null {
  const from = joints[start]?.[`${side}Shoulder` as const]?.x
  const feet: number[] = []
  const shoulders: number[] = []
  for (const skeleton of joints.slice(start, end + 1)) {
    const heel = skeleton?.[`${side}Heel` as const]
    const toe = skeleton?.[`${side}Toe` as const]
    const shoulder = skeleton?.[`${side}Shoulder` as const]
    if (heel && toe) feet.push(toe.x - heel.x)
    if (shoulder) shoulders.push(shoulder.x)
  }
  // Below 0 for someone facing left. Dividing by it makes forward positive for both.
  const foot = median(feet)
  if (from === undefined || !foot) return null
  let drift = 0
  for (const x of shoulders) {
    const moved = (x - from) / foot
    if (Math.abs(moved) > Math.abs(drift)) drift = moved
  }
  return drift
}

/** Finds the reps of a set that went at least halfway down, and measures each of them. */
export function measureReps(set: SetAngles, fps: number): RepMeasures[] {
  const { knee, thigh, torso } = set.angles
  const reps = findReps(set.joints, set.side).filter(({ bottom }) => {
    const lowest = thigh[bottom]
    // A knee that was hidden at the bottom says nothing about the depth, so the rep stays.
    return lowest === null || isSquat(lowest)
  })
  return reps.map((rep) => {
    const [from, to] = findPause(set, rep)
    const leans = torso.slice(rep.start, rep.end + 1).filter((lean) => lean !== null)
    return {
      ...rep,
      knee: knee[rep.bottom],
      thigh: thigh[rep.bottom],
      torso: leans.length > 0 ? Math.max(...leans) : null,
      descent: (from - rep.start) / fps,
      pause: (to - from) / fps,
      ascent: (rep.end - to) / fps,
      drift: findDrift(set, rep),
    }
  })
}
