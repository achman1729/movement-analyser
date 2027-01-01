/**
 * Purpose: Turns the joints of a set into five angles for every frame.
 * How it works: From the side, one half of the body hides the other. So the angles are measured on
 * the side the model sees best over the whole set. The joints are cleaned first (clean.ts), so a
 * joint that is hard to see is missing, and gives null instead of a wrong number.
 */
import { cleanFrames } from './clean'
import { correctKnee } from './correctKnee'
import { angleDeg } from './geometry'
import type { Joint, Skeleton } from './types'

export type Side = 'left' | 'right'

/** The joints that decide which side faces the camera. */
const SIDE_PARTS = ['Shoulder', 'Hip', 'Knee', 'Ankle'] as const

/**
 * The side facing the camera: the one whose shoulder, hip, knee and ankle the model sees best. Give
 * it all frames of a set, and one unclear frame can't change the side.
 */
export function nearSide(frames: (Skeleton | null)[]): Side {
  // Add up how clearly the model sees each joint on one side. A missing joint counts as 0.
  const score = (side: Side) => {
    let sum = 0
    for (const skeleton of frames) {
      for (const part of SIDE_PARTS) sum += skeleton?.[`${side}${part}` as const]?.visibility ?? 0
    }
    return sum
  }
  return score('left') >= score('right') ? 'left' : 'right'
}

/** Everything measured in a frame, in the order the page shows it. */
export const ANGLE_NAMES = ['knee', 'hip', 'thigh', 'torso', 'shin'] as const

/**
 * One of the angles, in degrees:
 * - knee: between hip and ankle, corrected (correctKnee.ts). About 180 when standing tall.
 * - hip: between shoulder and knee. About 180 when standing tall.
 * - thigh: the line from hip to knee against the horizontal. 90 when standing, 0 when the hip is as
 *   low as the knee, and below 0 when it's lower.
 * - torso and shin: how far they lean forward from upright. Below 0 when they lean back.
 */
export type AngleName = (typeof ANGLE_NAMES)[number]

/** What the page calls each angle. */
export const ANGLE_LABELS: Record<AngleName, string> = {
  knee: 'Knee',
  hip: 'Hip',
  thigh: 'Thigh',
  torso: 'Torso lean',
  shin: 'Shin lean',
}

/** The angles of a whole set: a list per angle, with one number per frame. Null where unknown. */
export interface SetAngles {
  side: Side
  /** The joints the angles were measured on, after cleaning. */
  joints: (Skeleton | null)[]
  angles: Record<AngleName, (number | null)[]>
}

/** The direction of a line in degrees: 0 along the first distance, 90 along the second. */
const direction = (along: number, across: number) => (Math.atan2(across, along) * 180) / Math.PI

/** The angle at b, or null when any of the three joints is missing. */
function angleAt(a?: Joint, b?: Joint, c?: Joint): number | null {
  if (!a || !b || !c) return null
  const angle = angleDeg(a, b, c)
  // NaN means two joints landed on the same spot, so there is no angle to show.
  return Number.isNaN(angle) ? null : angle
}

/** How far the line from the lower joint to the upper one leans forward from upright. */
function lean(lower: Joint | undefined, upper: Joint | undefined, facing: number): number | null {
  if (!lower || !upper || facing === 0) return null
  return direction(lower.y - upper.y, facing * (upper.x - lower.x))
}

/** Which way the lifter looks: 1 to the right, -1 to the left, 0 if the feet are never seen. */
function findFacing(frames: (Skeleton | null)[], side: Side): number {
  let sum = 0
  for (const skeleton of frames) {
    const heel = skeleton?.[`${side}Heel` as const]
    const toe = skeleton?.[`${side}Toe` as const]
    // Toes point forwards.
    if (heel && toe) sum += toe.x - heel.x
  }
  return Math.sign(sum)
}

/** Cleans the joints of a whole set, and measures every angle in every frame. */
export function measureAngles(frames: (Skeleton | null)[], fps: number): SetAngles {
  const side = nearSide(frames)
  const clean = cleanFrames(frames, fps)
  const facing = findFacing(clean, side)
  const angles: SetAngles['angles'] = { knee: [], hip: [], thigh: [], torso: [], shin: [] }
  for (const skeleton of clean) {
    const shoulder = skeleton?.[`${side}Shoulder` as const]
    const hip = skeleton?.[`${side}Hip` as const]
    const knee = skeleton?.[`${side}Knee` as const]
    const ankle = skeleton?.[`${side}Ankle` as const]
    const bend = angleAt(hip, knee, ankle)
    angles.knee.push(bend === null ? null : correctKnee(bend))
    angles.hip.push(angleAt(shoulder, hip, knee))
    // y runs down, so a hip above the knee has the smaller y.
    angles.thigh.push(hip && knee ? direction(Math.abs(knee.x - hip.x), knee.y - hip.y) : null)
    angles.torso.push(lean(hip, shoulder, facing))
    angles.shin.push(lean(ankle, knee, facing))
  }
  return { side, joints: clean, angles }
}
