/**
 * Purpose: Says what is wrong with a video, because a bad one gives wrong numbers.
 * How it works: From the side, the shoulders are almost behind each other. The further apart they
 * look, the less the camera was side-on. And a joint that is hidden for too long can't be measured.
 */
import type { SetAngles } from './angles'
import { CLIP_LIMITS } from './limits'
import { median } from './median'
import type { CameraView } from './recording'
import type { Skeleton } from './types'

/** The parts of the body that the measurements need. */
const PARTS = ['Shoulder', 'Hip', 'Knee', 'Ankle', 'Heel', 'Toe'] as const

/** What is wrong with a video. All false and empty when it's fine. */
export interface ClipProblems {
  /** It was filmed from the front or the back, by your own choice. The checks need the side. */
  wrongView: boolean
  /** It should be from the side, but the camera stood at an angle. */
  turned: boolean
  /** What was hidden too long, such as "knee". */
  hidden: string[]
}

/** How far apart the shoulders look, as part of the torso's length, in every frame that shows them. */
function shoulderWidths(frames: Skeleton[], side: SetAngles['side']): number[] {
  return frames.flatMap((skeleton) => {
    const { leftShoulder, rightShoulder } = skeleton
    const shoulder = skeleton[`${side}Shoulder`]
    const hip = skeleton[`${side}Hip`]
    if (!leftShoulder || !rightShoulder || !shoulder || !hip) return []
    const torso = Math.hypot(shoulder.x - hip.x, shoulder.y - hip.y)
    return [Math.abs(leftShoulder.x - rightShoulder.x) / torso]
  })
}

/** Looks for problems in a video. It skips the frames where nobody was found. */
export function checkClip(
  frames: (Skeleton | null)[],
  { joints, side }: SetAngles,
  view: CameraView,
): ClipProblems {
  const wrongView = view !== 'side'
  // The far shoulder is a guess of the model, so cleaning would often leave it out.
  const found = frames.filter((skeleton) => skeleton !== null)
  const width = median(shoulderWidths(found, side)) ?? 0
  const clean = joints.filter((skeleton) => skeleton !== null)
  const hidden = PARTS.filter((part) => {
    const missing = clean.filter((skeleton) => !skeleton[`${side}${part}`]).length
    return missing > CLIP_LIMITS.hidden * clean.length
  })
  return {
    wrongView,
    turned: !wrongView && width > CLIP_LIMITS.shoulderWidth,
    hidden: hidden.map((part) => part.toLowerCase()),
  }
}
