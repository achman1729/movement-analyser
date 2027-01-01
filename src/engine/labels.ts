/**
 * Purpose: Your own labels for a clip: where each rep is, how deep it was, and the angle
 * of the knee in a few frames. They are the right answers that the app is checked against later.
 * How it works: You mark every rep at its bottom, so the number of marks is the number of reps. The
 * labels of one clip go into one file, next to the file with its joints.
 */
import type { Depth } from './depth'
import type { Point } from './types'

/** Your verdict on one rep. */
export interface RepLabel {
  /** The bottom of the rep, in seconds. */
  time: number
  depth: Depth
}

/** The three points that make the angle of a knee, in video pixels. */
export interface KneePoints {
  hip: Point
  knee: Point
  ankle: Point
}

/** One knee that you measured by hand. */
export interface KneeLabel extends KneePoints {
  /** The moment of the frame, in seconds. */
  time: number
}

/** Everything you noted about one clip. */
export interface ClipLabels {
  /** In order of time. */
  reps: RepLabel[]
  /** In order of time. */
  knees: KneeLabel[]
}

/** Two marks closer together than this, in seconds, are about the same rep. No squat is that fast. */
const SAME_REP = 0.5
/** And closer than this, they are about the same frame. */
const SAME_FRAME = 0.01

/** Adds something in order of time. It takes the place of anything closer to it than `gap`. */
function addByTime<Item extends { time: number }>(items: Item[], item: Item, gap: number): Item[] {
  const others = items.filter((other) => Math.abs(other.time - item.time) >= gap)
  return [...others, item].sort((a, b) => a.time - b.time)
}

/** Adds a rep in order of time. If that rep already had a label, the new one takes its place. */
export const addRep = (reps: RepLabel[], rep: RepLabel) => addByTime(reps, rep, SAME_REP)

/** Adds a measured knee in order of time, instead of an earlier one in the same frame. */
export const addKnee = (knees: KneeLabel[], knee: KneeLabel) => addByTime(knees, knee, SAME_FRAME)

/** Rounds to a number of decimal places, which keeps the file readable. */
const round = (value: number, places: number) => Number(value.toFixed(places))
const roundPoint = ({ x, y }: Point): Point => ({ x: round(x, 1), y: round(y, 1) })

/** The labels of a clip as saved to a file. */
interface LabelsFile extends ClipLabels {
  format: 'movement-analyser-labels'
  version: 2
  /** File name of the video. */
  clip: string
}

/** The first version of the file only knew two levels: as low as the knee, or not. */
interface OldLabelsFile {
  format: 'movement-analyser-labels'
  version: 1
  reps: { time: number; deep: boolean }[]
  knees: KneeLabel[]
}

/** Turns the labels of a clip into the text of a JSON file. */
export function labelsToJson(clip: string, { reps, knees }: ClipLabels): string {
  const file: LabelsFile = {
    format: 'movement-analyser-labels',
    version: 2,
    clip,
    // Thousandths of a second are more than enough to find the frame again.
    reps: reps.map(({ time, depth }) => ({ time: round(time, 3), depth })),
    knees: knees.map(({ time, hip, knee, ankle }) => ({
      time: round(time, 3),
      hip: roundPoint(hip),
      knee: roundPoint(knee),
      ankle: roundPoint(ankle),
    })),
  }
  return `${JSON.stringify(file, null, 2)}\n`
}

/** Reads saved labels back. Throws an error if the text is something else. */
export function labelsFromJson(text: string): ClipLabels {
  const file = JSON.parse(text) as LabelsFile | OldLabelsFile
  if (file.format !== 'movement-analyser-labels' || file.version > 2) {
    throw new Error('This file has no labels from the movement analyser.')
  }
  if (file.version === 2) return { reps: file.reps, knees: file.knees }
  const reps = file.reps.map(({ time, deep }): RepLabel => ({
    time,
    depth: deep ? 'close' : 'shallow',
  }))
  return { reps, knees: file.knees }
}
