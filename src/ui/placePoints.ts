/**
 * Purpose: Decides what a press on the picture does while you measure a joint by hand.
 * How it works: The first three presses each put down a point. After that, a press takes hold of the
 * nearest point, and dragging moves it by the same distance. So a finger never has to cover the
 * point it moves.
 */
import type { Point } from '../engine/types'

/** The points so far, and which of them is being moved. */
export interface Placed {
  points: Point[]
  held: number
}

/** How many points make an angle. */
export const POINTS_NEEDED = 3

/** Puts down a new point, or takes hold of the nearest one when there are enough. */
export function pressAt(points: Point[], at: Point): Placed {
  if (points.length < POINTS_NEEDED) return { points: [...points, at], held: points.length }
  const distances = points.map((point) => Math.hypot(point.x - at.x, point.y - at.y))
  return { points, held: distances.indexOf(Math.min(...distances)) }
}

/** Moves the held point by a distance. */
export function movePoint({ points, held }: Placed, dx: number, dy: number): Placed {
  const moved = points.map((point, index) =>
    index === held ? { x: point.x + dx, y: point.y + dy } : point,
  )
  return { points: moved, held }
}
