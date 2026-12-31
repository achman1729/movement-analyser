/**
 * Purpose: Makes the joints of a whole set fit to measure: no guesses, no short gaps, no shaking.
 * How it works: It follows one joint at a time through all frames. First it drops the places the
 * model wasn't sure about. Then it bridges short gaps with a straight line, and smooths what is left
 * (smooth.ts). Long gaps stay empty, because there is no telling what happened there.
 */
import { smooth } from './smooth'
import { JOINT_NAMES, type Joint, type JointName, type Skeleton } from './types'

/** How sure the model must be of a joint, from 0 to 1. */
export const MIN_VISIBILITY = 0.5

/** The longest gap to bridge, in seconds. In that time, a lifter can't go down and up again. */
const MAX_GAP_SECONDS = 0.25

/** One joint in every frame, or null where it can't be seen. */
type Track = (Joint | null)[]

/** Bridges the gaps of up to this many frames. A gap needs a joint on both sides. */
function fillGaps(track: Track, maxGap: number): Track {
  const filled = [...track]
  let before = -1
  track.forEach((joint, index) => {
    if (!joint) return
    const from = track[before]
    const steps = index - before
    if (from && steps - 1 <= maxGap) {
      for (let step = 1; step < steps; step++) {
        const share = step / steps
        const between = (a: number, b: number) => a + share * (b - a)
        filled[before + step] = {
          x: between(from.x, joint.x),
          y: between(from.y, joint.y),
          visibility: between(from.visibility, joint.visibility),
        }
      }
    }
    before = index
  })
  return filled
}

/** Smooths each stretch without gaps on its own. */
function smoothTrack(track: Track, fps: number): Track {
  const smoothed = [...track]
  let start = 0
  while (start < track.length) {
    const gap = track.indexOf(null, start)
    const end = gap === -1 ? track.length : gap
    const stretch = track.slice(start, end).filter((joint) => joint !== null)
    const xs = smooth(
      stretch.map(({ x }) => x),
      fps,
    )
    const ys = smooth(
      stretch.map(({ y }) => y),
      fps,
    )
    stretch.forEach(({ visibility }, i) => {
      smoothed[start + i] = { x: xs[i], y: ys[i], visibility }
    })
    start = end + 1
  }
  return smoothed
}

/**
 * Cleans the joints of a whole set. Every joint in the result can be trusted. A frame is null when
 * none of its joints can. The back line stays as it is.
 */
export function cleanFrames(frames: (Skeleton | null)[], fps: number): (Skeleton | null)[] {
  const maxGap = Math.round(MAX_GAP_SECONDS * fps)
  const tracks = JOINT_NAMES.map((name): [JointName, Track] => {
    const seen = frames.map((skeleton) => {
      const joint = skeleton?.[name]
      return joint && joint.visibility >= MIN_VISIBILITY ? joint : null
    })
    return [name, smoothTrack(fillGaps(seen, maxGap), fps)]
  })

  return frames.map((skeleton, index) => {
    const clean: Skeleton = {}
    for (const [name, track] of tracks) {
      const joint = track[index]
      if (joint) clean[name] = joint
    }
    if (Object.keys(clean).length === 0) return null
    if (skeleton?.back) clean.back = skeleton.back
    return clean
  })
}
