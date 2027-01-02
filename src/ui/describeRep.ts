/**
 * Purpose: Turns the numbers of one rep into the short texts of the rep table.
 * How it works: One text per column, in the order of the columns. Whole numbers are precise enough
 * for angles, and tenths of a second for times.
 */
import { DEPTH_GOALS, levelOf } from '../engine/depth'
import type { RepMeasures } from '../engine/measureReps'

/** The columns of the table, after the number of the rep. */
export const REP_COLUMNS = ['Depth', 'Knee', 'Torso lean', 'Down', 'Bottom', 'Up', 'Bar drift']

export const UNKNOWN = 'not visible'

const depthNames = new Map(DEPTH_GOALS)

const degrees = (angle: number | null) => (angle === null ? UNKNOWN : `${Math.round(angle)}°`)
const seconds = (time: number) => `${time.toFixed(1)} s`

/** A number with a word for its direction, such as "3° above". */
export function direction(
  value: number,
  unit: string,
  words: [above: string, zero: string, below: string],
) {
  const size = Math.abs(Math.round(value))
  if (size === 0) return words[1]
  return `${size}${unit} ${value > 0 ? words[0] : words[2]}`
}

/** The level of depth, with the angle it comes from, such as "Parallel (3° above)". */
const depth = (thigh: number) =>
  `${depthNames.get(levelOf(thigh))} (${direction(thigh, '°', ['above', 'level', 'below'])})`

/** The texts of one rep, one for each column. */
export function describeRep(rep: RepMeasures): string[] {
  const { thigh, knee, torso, descent, pause, ascent, drift } = rep
  return [
    thigh === null ? UNKNOWN : depth(thigh),
    degrees(knee),
    degrees(torso),
    seconds(descent),
    seconds(pause),
    seconds(ascent),
    drift === null ? UNKNOWN : direction(100 * drift.value, '%', ['forward', 'none', 'back']),
  ]
}
