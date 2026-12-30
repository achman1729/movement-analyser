/**
 * Purpose: Turns one frame's joints into the knee and hip angles shown on the page.
 * How it works: From the side, one half of the body hides the other. So the angles are measured on
 * the side the model sees best over the whole set. It expects clean joints (clean.ts), so a joint
 * that is hard to see is missing, and gives null instead of a wrong number.
 */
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

/** What can be measured from the side. */
export interface SideAngles {
  /** Angle at the knee between hip and ankle, in degrees. About 180 when standing tall. */
  knee: number | null
  /** Angle at the hip between shoulder and knee, in degrees. About 180 when standing tall. */
  hip: number | null
}

/** The angle at b, or null when any of the three joints is missing. */
function angleAt(a?: Joint, b?: Joint, c?: Joint): number | null {
  if (!a || !b || !c) return null
  const angle = angleDeg(a, b, c)
  // NaN means two joints landed on the same spot, so there is no angle to show.
  return Number.isNaN(angle) ? null : angle
}

/** Knee and hip angles on one side of the body; null where a joint is missing. */
export function sideAngles(skeleton: Skeleton, side: Side): SideAngles {
  const shoulder = skeleton[`${side}Shoulder` as const]
  const hip = skeleton[`${side}Hip` as const]
  const knee = skeleton[`${side}Knee` as const]
  const ankle = skeleton[`${side}Ankle` as const]
  return { knee: angleAt(hip, knee, ankle), hip: angleAt(shoulder, hip, knee) }
}
