/**
 * Purpose: The texts of the form checks: one sentence that sums up the set, and what each check means.
 * How it works: It counts the reps of each depth, and takes the average of the times.
 */
import type { CheckName } from '../engine/checkReps'
import { DEPTH_GOALS, levelOf } from '../engine/depth'
import type { RepMeasures } from '../engine/measureReps'

/** For each check: its name, and what it means when a rep is listed there. */
export const CHECK_TEXTS: Record<CheckName, [name: string, meaning: string]> = {
  shallow: ['Above your depth', 'You stopped higher than the depth you are judged by.'],
  uneven: ['Uneven depth', 'You stopped clearly higher than in your deepest rep.'],
  hipsFirst: ['Hips rising first', 'Your torso tipped forward at the start of the way up.'],
  drift: ['Bar drift', 'The bar moved far forward or back.'],
  heels: [
    'Heels lifting',
    'Your heel came up. Stiff ankles can cause that, and a small raise under your heels can help.',
  ],
  slower: ['Slowing down', 'Coming up took much longer than in your first rep.'],
}

/** The average of a list that isn't empty, as a time. */
function average(times: number[]): string {
  let sum = 0
  for (const time of times) sum += time
  return `${(sum / times.length).toFixed(1)} s`
}

/** Sums up a set with at least one rep, such as "1 chair height, 3 parallel. …". */
export function describeSet(reps: RepMeasures[]): string {
  const counts = DEPTH_GOALS.flatMap(([level, name]) => {
    const count = reps.filter(({ thigh }) => thigh !== null && levelOf(thigh) === level).length
    return count > 0 ? [`${count} ${name.toLowerCase()}`] : []
  })
  const depths = counts.length > 0 ? counts.join(', ') : 'Depth not visible'
  const down = average(reps.map(({ descent }) => descent))
  const up = average(reps.map(({ ascent }) => ascent))
  return `${depths}. On average ${down} down and ${up} up.`
}

/** What the checks found, before the list of it. */
export function describeFlags(count: number): string {
  if (count === 0) return 'Nothing to point out in this set.'
  return `${count} ${count === 1 ? 'thing' : 'things'} to look at. Press a rep to go there.`
}
