/**
 * Purpose: The words of the card about the path of the bar.
 * How it works: Whole centimetres are precise enough. The app can't tell a good path from a bad one
 * yet, so it only says what it saw.
 */
import type { Peak } from '../engine/measureReps'
import type { Rep } from '../engine/reps'
import { direction, UNKNOWN } from './describeRep'

/** How far the bar went in one rep, such as "4 cm forward". */
export const describeDrift = (drift: Peak | null) =>
  drift === null ? UNKNOWN : direction(drift.value, ' cm', ['forward', 'straight', 'back'])

/** One sentence about the whole set. */
export function describeBar(drifts: (Peak | null)[]): string {
  const sizes = drifts.flatMap((drift) => (drift ? [Math.abs(drift.value)] : []))
  if (sizes.length === 0) return 'The plate was hidden at the start of every rep.'
  const most = Math.round(Math.max(...sizes))
  if (most === 0) return 'The bar went straight down and up.'
  return `The bar moved up to ${most} cm forward or back.`
}

/** The frame to look at: where the bar was furthest off, or else the bottom of the rep. */
export const momentOf = (drift: Peak | null, rep: Rep) =>
  drift === null ? rep.bottom : drift.frame
