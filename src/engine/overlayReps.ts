/**
 * Purpose: Lays two reps over each other, to see how the movement changed.
 * How it works: Two reps never take equally long. So it doesn't compare them by time, but by how far
 * along each is: halfway is always the bottom. Both figures stand on the same ankle, because people
 * shift their feet a little between reps. Only the side facing the camera is drawn.
 */
import type { SetAngles } from './angles'
import type { Rep } from './reps'
import type { Point } from './types'

/** A line between two joints, measured from the ankle. */
export type Line = [from: Point, to: Point]

/** The lines of the figure, from head to toe. */
const LINES = [
  ['Ear', 'Shoulder'],
  ['Shoulder', 'Hip'],
  ['Hip', 'Knee'],
  ['Knee', 'Ankle'],
  ['Ankle', 'Heel'],
  ['Heel', 'Toe'],
  ['Toe', 'Ankle'],
] as const

/** The frame at a point in a rep: 0 is standing before it, 0.5 is the bottom and 1 standing again. */
export function frameAt({ start, bottom, end }: Rep, progress: number): number {
  const part = progress * 2
  return Math.round(
    part <= 1 ? start + part * (bottom - start) : bottom + (part - 1) * (end - bottom),
  )
}

/** The figure in one frame. A line with a hidden joint is left out. */
export function figureAt({ joints, side }: SetAngles, frame: number): Line[] {
  const skeleton = joints[frame]
  const ankle = skeleton?.[`${side}Ankle` as const]
  if (!skeleton || !ankle) return []
  const place = ({ x, y }: Point): Point => ({ x: x - ankle.x, y: y - ankle.y })
  return LINES.flatMap(([from, to]) => {
    const a = skeleton[`${side}${from}` as const]
    const b = skeleton[`${side}${to}` as const]
    return a && b ? [[place(a), place(b)] as Line] : []
  })
}

/** The box that holds the figure in every frame of these reps. */
export interface Box {
  left: number
  top: number
  width: number
  height: number
}

/** Finds that box, with some room around it. */
export function boxAround(set: SetAngles, reps: Rep[]): Box {
  // Start at the ankle, so there is always something in the box.
  const xs = [0]
  const ys = [0]
  for (const { start, end } of reps) {
    for (let frame = start; frame <= end; frame++) {
      for (const point of figureAt(set, frame).flat()) {
        xs.push(point.x)
        ys.push(point.y)
      }
    }
  }
  const [left, top] = [Math.min(...xs), Math.min(...ys)]
  const [width, height] = [Math.max(...xs) - left, Math.max(...ys) - top]
  const room = Math.max(width, height, 1) * 0.05
  return {
    left: left - room,
    top: top - room,
    width: width + 2 * room,
    height: height + 2 * room,
  }
}
