/**
 * Purpose: Draws the picture that shows how deep a squat was.
 * How it works: The frame from the video comes first, then the skeleton, a dashed level line through
 * the knee, and a dark bar at the bottom with the verdict. Every size grows with the picture.
 */
import type { Point, Skeleton } from '../engine/types'
import { drawSkeleton } from './drawSkeleton'

/** Draws everything on an empty canvas that has the size of the video. */
export function drawLift(
  ctx: CanvasRenderingContext2D,
  picture: ImageBitmap | null,
  skeleton: Skeleton | null,
  knee: Point | undefined,
  lines: string[],
): void {
  const { width, height } = ctx.canvas
  // This clears the canvas first, so the video goes behind it afterwards.
  if (skeleton) drawSkeleton(ctx, skeleton)
  ctx.globalCompositeOperation = 'destination-over'
  if (picture) ctx.drawImage(picture, 0, 0, width, height)
  ctx.fillStyle = 'black'
  ctx.fillRect(0, 0, width, height)
  ctx.globalCompositeOperation = 'source-over'

  const size = Math.max(width, height) / 32
  if (knee) {
    ctx.strokeStyle = '#22d3ee'
    ctx.lineWidth = size / 8
    ctx.setLineDash([size / 2, size / 2])
    ctx.beginPath()
    ctx.moveTo(0, knee.y)
    ctx.lineTo(width, knee.y)
    ctx.stroke()
    ctx.setLineDash([])
  }

  const top = height - size * (1.4 * lines.length + 0.6)
  ctx.fillStyle = 'rgba(0, 0, 0, 0.7)'
  ctx.fillRect(0, top, width, height - top)
  ctx.fillStyle = 'white'
  ctx.font = `${size}px system-ui, sans-serif`
  lines.forEach((line, index) => ctx.fillText(line, size / 2, top + size * (1.4 * index + 1.3)))
}
