/**
 * Purpose: Draws the path of the bar over the video, for the rep on screen.
 * How it works: The whole path of the rep is one line, so you see at once whether it goes straight up
 * and down. A dot shows where the bar is now. A thin upright line through the start is there to
 * compare with.
 */
import type { Bar } from '../engine/recording'
import type { Rep } from '../engine/reps'
import { strokeWithEdge } from './drawSkeleton'

/** Draws on top of what the canvas already shows. `frame` is the one on screen. */
export function drawBar(
  canvas: HTMLCanvasElement | null,
  { plate, points }: Bar,
  reps: Rep[],
  frame: number,
): void {
  const ctx = canvas?.getContext('2d')
  const rep = reps.find(({ start, end }) => start <= frame && frame <= end)
  if (!ctx || !rep) return
  const width = Math.max(2, Math.max(ctx.canvas.width, ctx.canvas.height) / 200)
  const path = points.slice(rep.start, rep.end + 1).filter((point) => point !== null)
  if (path.length === 0) return

  const [first] = path
  const heights = path.map(({ y }) => y)
  ctx.lineWidth = width / 2
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)'
  ctx.setLineDash([2 * width, 2 * width])
  ctx.beginPath()
  ctx.moveTo(first.x, Math.min(...heights) - plate / 2)
  ctx.lineTo(first.x, Math.max(...heights) + plate / 2)
  ctx.stroke()
  ctx.setLineDash([])

  ctx.beginPath()
  ctx.moveTo(first.x, first.y)
  for (const { x, y } of path) ctx.lineTo(x, y)
  strokeWithEdge(ctx, '#22d3ee', width, 2 * width)

  const now = points[frame]
  if (!now) return
  ctx.beginPath()
  ctx.arc(now.x, now.y, 1.6 * width, 0, 2 * Math.PI)
  ctx.fillStyle = '#22d3ee'
  ctx.fill()
  ctx.stroke()
}
