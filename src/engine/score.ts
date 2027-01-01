/**
 * Purpose: Scores the app: how well its answers for a clip match your own labels.
 * How it works: You marked the bottom of every rep, so a mark belongs to the rep that was going on
 * at that moment. Then it compares the number of reps, the verdicts on depth and the knee angles.
 */
import { measureAngles } from './angles'
import { angleDeg } from './geometry'
import type { ClipLabels } from './labels'
import { measureReps } from './measureReps'
import { frameIndexAt, type Recording } from './recording'

/** The score of one clip. */
export interface ClipScore {
  /** How many reps the app found, and how many you marked. */
  found: number
  marked: number
  /** Whether each of your marks is in a rep of its own, and the app found no others. */
  repsRight: boolean
  /** In how many reps both agree on the depth, out of the reps that both know. */
  depthRight: number
  depthKnown: number
  /** For each knee you measured, how many degrees the app is above your angle. */
  kneeErrors: number[]
}

/** The app calls a rep deep enough when the table says "level" or "below". */
const isDeep = (thigh: number) => Math.round(thigh) <= 0

/** Compares the app's answers for one clip with your labels. */
export function scoreClip({ frames, fps }: Recording, labels: ClipLabels): ClipScore {
  const set = measureAngles(frames, fps)
  const reps = measureReps(set, fps)
  const frameAt = (time: number) => frameIndexAt(time, fps, frames.length)

  const matched = new Set<number>()
  let depthRight = 0
  let depthKnown = 0
  for (const { time, deep } of labels.reps) {
    const frame = frameAt(time)
    const rep = reps.find(({ start, end }) => frame >= start && frame <= end)
    if (!rep || matched.has(rep.bottom)) continue
    matched.add(rep.bottom)
    if (rep.thigh === null) continue
    depthKnown++
    if (isDeep(rep.thigh) === deep) depthRight++
  }

  const kneeErrors = labels.knees.flatMap(({ time, hip, knee, ankle }) => {
    const angle = set.angles.knee[frameAt(time)]
    return angle === null ? [] : [angle - angleDeg(hip, knee, ankle)]
  })
  const found = reps.length
  const marked = labels.reps.length
  const repsRight = found === marked && matched.size === marked
  return { found, marked, repsRight, depthRight, depthKnown, kneeErrors }
}
