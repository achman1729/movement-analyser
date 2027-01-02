/**
 * Purpose: Decides what a press on the picture does while you mark something by hand.
 * How it works: The first presses each put down a point. After that, a press takes hold of the
 * nearest point, and dragging moves it by the same distance. So a finger never has to cover the
 * point it moves.
 */
import { angleDeg } from '../engine/geometry'
import type { Point } from '../engine/types'

/** The points so far, and which of them is being moved. */
export interface Placed {
  points: Point[]
  held: number
}

/** Puts down a new point, or takes hold of the nearest one when there are enough. */
export function pressAt(points: Point[], at: Point, needed: number): Placed {
  if (points.length < needed) return { points: [...points, at], held: points.length }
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

/** What the button says when the points can't be right, and then it can't be pressed. */
export const TOO_CLOSE = 'Too close together'

/** What the button says for the hip, the knee and the ankle. */
export function describeAngle([hip, knee, ankle]: Point[]): string {
  const angle = angleDeg(hip, knee, ankle)
  // Two points on the same spot make no angle.
  return Number.isNaN(angle) ? TOO_CLOSE : `Keep ${Math.round(angle)}°`
}

/** A plate of fewer pixels than this is too small to follow. */
const SMALLEST_PLATE = 16

/** How wide the plate is, from its middle and a point on its edge. */
export const plateWidth = ([middle, edge]: Point[]) =>
  2 * Math.hypot(edge.x - middle.x, edge.y - middle.y)

/** What the button says for the middle and the edge of a plate. */
export const describePlate = (points: Point[]) =>
  plateWidth(points) < SMALLEST_PLATE ? TOO_CLOSE : 'Follow this plate'
