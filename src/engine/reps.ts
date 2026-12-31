/**
 * Purpose: Finds the reps in a set: where each one starts, where it's lowest and where it ends.
 * How it works: It follows the height of the hip. The highest and the lowest point of the whole set
 * give a scale from 1 (standing) to 0 (at the bottom). A rep starts once the hip sinks below one
 * line, and is only over when it's back above a second line higher up. So a hip that shakes around
 * one line can't count twice. Stepping away from the rack and back hardly lowers the hip, so that
 * never reaches the first line.
 */
import type { Side } from './angles'
import type { Skeleton } from './types'

/** One rep. All three are frame numbers, counted from 0. */
export interface Rep {
  /** The last frame of standing, before going down. */
  start: number
  /** The frame with the lowest hip. */
  bottom: number
  /** The first frame of standing again. */
  end: number
}

/**
 * Below this height, on the scale from 0 to 1, the lifter is on the way down. It's a bit above halfway,
 * so a shallow rep in a deep set isn't missed. measureReps leaves out what stopped above halfway.
 */
const DOWN = 0.6
/** And above this one, standing again. */
const UP = 0.75

/** This close to the highest point before or after a rep, as part of its depth, counts as standing. */
const STANDING = 0.05

/** The hip has to sink by at least this part of the leg's length. Otherwise there was no squat. */
const MIN_TRAVEL = 0.2

/** How high the hip is in every frame, in pixels, and how long the leg is. */
function followHip(joints: (Skeleton | null)[], side: Side) {
  let leg = 0
  const heights = joints.map((skeleton) => {
    const hip = skeleton?.[`${side}Hip` as const]
    const ankle = skeleton?.[`${side}Ankle` as const]
    if (hip && ankle) leg = Math.max(leg, Math.hypot(hip.x - ankle.x, hip.y - ankle.y))
    // y runs down, and height runs up.
    return hip ? -hip.y : null
  })
  return { heights, leg }
}

/** A frame where the hip was seen. */
interface Seen {
  frame: number
  height: number
}

const highest = (part: Seen[]) => Math.max(...part.map(({ height }) => height))

/** The lowest frame of every rep. The lifter has to stand before the first and after the last. */
function findBottoms(seen: Seen[], lowest: number, travel: number): Seen[] {
  const bottoms: Seen[] = []
  // The lowest frame of the rep that's going on, or null between two reps.
  let current: Seen | null = null
  let stood = false
  for (const now of seen) {
    const height = (now.height - lowest) / travel
    if (height > UP) {
      if (current) bottoms.push(current)
      current = null
      stood = true
    } else if (current) {
      if (now.height < current.height) current = now
    } else if (stood && height < DOWN) {
      current = now
    }
  }
  return bottoms
}

/** Finds the reps of a set in the cleaned joints of all its frames. */
export function findReps(joints: (Skeleton | null)[], side: Side): Rep[] {
  const { heights, leg } = followHip(joints, side)
  const seen = heights.flatMap((height, frame) => (height === null ? [] : [{ frame, height }]))
  if (seen.length === 0) return []
  const lowest = Math.min(...seen.map(({ height }) => height))
  const travel = highest(seen) - lowest
  if (leg === 0 || travel < MIN_TRAVEL * leg) return []

  const bottoms = findBottoms(seen, lowest, travel)
  return bottoms.map((bottom, index) => {
    // From the bottom of the rep before this one to the bottom of the next one.
    const from = bottoms[index - 1]?.frame ?? -1
    const to = bottoms[index + 1]?.frame ?? Infinity
    const before = seen.filter(({ frame }) => frame > from && frame < bottom.frame)
    const after = seen.filter(({ frame }) => frame > bottom.frame && frame < to)
    /** Whether the lifter stands as tall as they get on that side of the rep, or nearly. */
    const stands = (part: Seen[]) => {
      const top = highest(part)
      return ({ height }: Seen) => top - height <= STANDING * (top - bottom.height)
    }
    return {
      start: before.findLast(stands(before))!.frame,
      bottom: bottom.frame,
      end: after.find(stands(after))!.frame,
    }
  })
}
