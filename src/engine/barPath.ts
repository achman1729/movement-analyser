/**
 * Purpose: Measures how far the bar moved forward or back in a rep, in centimetres.
 * How it works: A full-size plate is 45 cm wide everywhere in the world. So the plate in the video
 * tells how many pixels go into a centimetre.
 */
import type { SetAngles } from './angles'
import { findPeak, footLength, type Peak } from './measureReps'
import type { Bar } from './recording'
import type { Rep } from './reps'

/** How wide a full-size plate is, in centimetres. */
export const PLATE_CM = 45

/**
 * The furthest the bar was from where it started, in centimetres. Above 0 is forward, and below 0 is
 * back. Null when the plate or the foot was hidden.
 */
export function measureBar(set: SetAngles, { plate, points }: Bar, rep: Rep): Peak | null {
  const foot = footLength(set, rep)
  const first = points[rep.start]
  if (!foot || !first) return null
  const cm = (Math.sign(foot) * PLATE_CM) / plate
  const moved = points
    .slice(rep.start, rep.end + 1)
    .map((point) => point && (point.x - first.x) * cm)
  return findPeak(moved, rep.start, Math.abs)
}
