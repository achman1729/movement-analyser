/**
 * Purpose: Your own labels for a clip: where each rep is, and whether it was deep enough. They are
 * the right answers that the app is checked against later.
 * How it works: You mark every rep at its bottom, so the number of marks is the number of reps. The
 * labels of one clip go into one file, next to the file with its joints.
 */

/** Your verdict on one rep. */
export interface RepLabel {
  /** The bottom of the rep, in seconds. */
  time: number
  /** Whether the hip went down to the height of the knee, or lower. */
  deep: boolean
}

/** Everything you noted about one clip. */
export interface ClipLabels {
  /** In order of time. */
  reps: RepLabel[]
}

/** Two marks closer together than this, in seconds, are about the same rep. No squat is that fast. */
const SAME_REP = 0.5

/** Adds a rep in order of time. If that rep already had a label, the new one takes its place. */
export function addRep(reps: RepLabel[], rep: RepLabel): RepLabel[] {
  const others = reps.filter((other) => Math.abs(other.time - rep.time) >= SAME_REP)
  return [...others, rep].sort((a, b) => a.time - b.time)
}

/** The labels of a clip as saved to a file. */
interface LabelsFile extends ClipLabels {
  format: 'movement-analyser-labels'
  version: 1
  /** File name of the video. */
  clip: string
}

/** Turns the labels of a clip into the text of a JSON file. */
export function labelsToJson(clip: string, { reps }: ClipLabels): string {
  const file: LabelsFile = {
    format: 'movement-analyser-labels',
    version: 1,
    clip,
    // Thousandths of a second are more than enough to find the frame again.
    reps: reps.map(({ time, deep }) => ({ time: Number(time.toFixed(3)), deep })),
  }
  return `${JSON.stringify(file, null, 2)}\n`
}

/** Reads saved labels back. Throws an error if the text is something else. */
export function labelsFromJson(text: string): ClipLabels {
  const file = JSON.parse(text) as LabelsFile
  if (file.format !== 'movement-analyser-labels' || file.version !== 1) {
    throw new Error('This file has no labels from the movement analyser.')
  }
  return { reps: file.reps }
}
