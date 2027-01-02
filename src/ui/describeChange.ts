/**
 * Purpose: The words for a comparison: what changed between two sets, or between two reps.
 * How it works: Each measurement has a name for the table, and a sentence for when it went up and for
 * when it went down. The size of a change comes from the rounded numbers in the table, so the two
 * never disagree.
 */
import type { Change, Compared, Typical } from '../engine/compareReps'

interface Words {
  name: string
  /** Around the size of the change, such as "You leaned 6° further forward." */
  up: (size: string) => string
  down: (size: string) => string
}

const WORDS: Record<Compared, Words> = {
  torso: {
    name: 'Torso lean',
    up: (size) => `You leaned ${size} further forward.`,
    down: (size) => `You leaned ${size} less forward.`,
  },
  // A smaller angle is a lower hip.
  thigh: {
    name: 'Thigh above level',
    up: (size) => `You stopped ${size} higher.`,
    down: (size) => `You went ${size} deeper.`,
  },
  shin: {
    name: 'Shin lean',
    up: (size) => `Your shins leaned ${size} further forward.`,
    down: (size) => `Your shins leaned ${size} less forward.`,
  },
  descent: {
    name: 'Way down',
    up: (size) => `Going down took ${size} longer.`,
    down: (size) => `Going down was ${size} faster.`,
  },
  ascent: {
    name: 'Way up',
    up: (size) => `Coming up took ${size} longer.`,
    down: (size) => `Coming up was ${size} faster.`,
  },
}

/** Rounded and with its unit: whole degrees, or tenths of a second. */
function write(measure: Compared, value: number): string {
  if (measure === 'descent' || measure === 'ascent') return `${value.toFixed(1)} s`
  // Adding 0 turns -0 into 0.
  return `${Math.round(value) + 0}°`
}

/** The middle rep, with how much the reps differ, such as "36° ± 2°". One rep has nothing to add. */
const writeTypical = (measure: Compared, { middle, spread }: Typical) =>
  spread === 0 ? write(measure, middle) : `${write(measure, middle)} ± ${write(measure, spread)}`

/** How much it changed. */
function sizeOf({ measure, before, after }: Change): string {
  const places = measure === 'descent' || measure === 'ascent' ? 1 : 0
  return write(
    measure,
    Math.abs(Number(after.middle.toFixed(places)) - Number(before.middle.toFixed(places))),
  )
}

/** The row of a table: the name, both values, and the change. */
export function changeRow(change: Change): string[] {
  const { measure, before, after, way } = change
  const sign = way > 0 ? '+' : '−'
  return [
    WORDS[measure].name,
    writeTypical(measure, before),
    writeTypical(measure, after),
    way === 0 ? 'about the same' : `${sign}${sizeOf(change)}`,
  ]
}

/** One sentence for everything that clearly changed, or one that says nothing did. */
export function describeChanges(changes: Change[]): string[] {
  const clear = changes.filter(({ way }) => way !== 0)
  if (clear.length === 0) return ['Nothing clearly changed.']
  const sentences = clear.map((change) =>
    WORDS[change.measure][change.way > 0 ? 'up' : 'down'](sizeOf(change)),
  )
  const changed = new Set(clear.map(({ measure }) => measure))
  if (changed.has('torso') && changed.has('thigh'))
    sentences.push('Going deeper or less deep also changes how far you lean.')
  return sentences
}
