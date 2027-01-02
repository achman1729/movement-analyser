/**
 * Purpose: Measures every rep of a set: how deep it went, how long each part took, how far the torso
 * leaned, how far the bar drifted and whether the heels came up.
 * How it works: findReps says where a rep starts, where it's lowest and where it ends. This reads the
 * angles and the joints between those frames. Until you mark the plate, the shoulder stands in for
 * the bar, because the bar rests there.
 */
import type { SetAngles } from './angles'
import { SQUAT_LIMITS } from './limits'
import { median } from './median'
import type { Bar } from './recording'
import { findReps, type Rep } from './reps'

/** The most something changed in a rep, and the frame where that was. */
export interface Peak {
  value: number
  frame: number
}

/** Everything measured in one rep. Null where a joint couldn't be seen. */
export interface RepMeasures extends Rep {
  /** The angles in the lowest frame. The thigh is below 0 when the hip is lower than the knee. */
  knee: number | null
  thigh: number | null
  /** How far the shin leans forward. That takes a knee that moves over the toes, and a bendy ankle. */
  shin: number | null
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
  drift: Peak | null
  /** How far the heel came up since the start, as part of the foot's length. */
  heelRise: Peak | null
  /**
   * How many degrees the torso tipped forward in the first third of the way up. It grows when the
   * hips rise before the shoulders do.
   */
  leanGrowth: Peak | null
}

/** This close to the lowest point, as part of the rep's depth, still counts as the bottom. */
const BOTTOM = 0.03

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

/** Of a list with one value per frame, the largest one. Null when nothing was seen. */
export function findPeak(values: (number | null)[], from: number, size = (value: number) => value) {
  let peak: Peak | null = null
  values.forEach((value, index) => {
    if (value === null) return
    if (!peak || size(value) > size(peak.value)) peak = { value, frame: from + index }
  })
  return peak as Peak | null
}

/**
 * How long the foot is in the video during a rep. Below 0 for someone facing left. Dividing by it
 * makes forward positive for both.
 */
export function footLength({ joints, side }: SetAngles, { start, end }: Rep): number | undefined {
  const feet = joints.slice(start, end + 1).flatMap((skeleton) => {
    const heel = skeleton?.[`${side}Heel` as const]
    const toe = skeleton?.[`${side}Toe` as const]
    return heel && toe ? [toe.x - heel.x] : []
  })
  return median(feet)
}

/** How far the bar moved forward or back, and the heel up, as parts of the foot's length. */
function followFoot(set: SetAngles, rep: Rep, bar?: Bar) {
  const { joints, side } = set
  const { start, end } = rep
  const foot = footLength(set, rep)
  const placesOf = (part: 'Shoulder' | 'Heel', axis: 'x' | 'y') =>
    joints.map((skeleton) => skeleton?.[`${side}${part}` as const]?.[axis] ?? null)
  const barPlaces = bar ? bar.points.map((point) => point?.x ?? null) : placesOf('Shoulder', 'x')
  const moved = (all: (number | null)[], length = 0) => {
    const places = all.slice(start, end + 1)
    const first = places[0]
    if (first === null || !length) return places.map(() => null)
    return places.map((place) => (place === null ? null : (place - first) / length))
  }
  return {
    drift: findPeak(moved(barPlaces, foot), start, Math.abs),
    // y runs down, so a heel that comes up gets a smaller y.
    heelRise: findPeak(moved(placesOf('Heel', 'y'), -Math.abs(foot ?? 0)), start),
  }
}

/** How much further the torso leans in the first third of the way up than at the bottom. */
function findLeanGrowth(torso: (number | null)[], from: number, end: number): Peak | null {
  const atBottom = torso[from]
  if (atBottom === null) return null
  const part = torso.slice(from, from + Math.ceil((end - from) / 3) + 1)
  return findPeak(
    part.map((lean) => (lean === null ? null : lean - atBottom)),
    from,
  )
}

/**
 * Finds the reps of a set and measures each of them. A dip where the thigh stopped above `highest`,
 * in degrees above level, isn't a squat. Normally that's halfway down. The bar is there once you
 * marked its plate.
 */
export function measureReps(
  set: SetAngles,
  fps: number,
  highest = SQUAT_LIMITS.halfway,
  bar?: Bar,
): RepMeasures[] {
  const { knee, thigh, torso, shin } = set.angles
  const reps = findReps(set.joints, set.side).filter(({ bottom }) => {
    const lowest = thigh[bottom]
    // A knee that was hidden at the bottom says nothing about the depth, so the rep stays.
    return lowest === null || lowest <= highest
  })
  return reps.map((rep) => {
    const [from, to] = findPause(set, rep)
    const leans = torso.slice(rep.start, rep.end + 1).filter((lean) => lean !== null)
    return {
      ...rep,
      knee: knee[rep.bottom],
      thigh: thigh[rep.bottom],
      shin: shin[rep.bottom],
      torso: leans.length > 0 ? Math.max(...leans) : null,
      descent: (from - rep.start) / fps,
      pause: (to - from) / fps,
      ascent: (rep.end - to) / fps,
      ...followFoot(set, rep, bar),
      leanGrowth: findLeanGrowth(torso, to, rep.end),
    }
  })
}
