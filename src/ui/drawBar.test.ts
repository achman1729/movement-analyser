/**
 * Purpose: Unit tests for drawBar.ts.
 * How it works: It draws on a pretend canvas that writes down every line and dot. Runs with
 * `pnpm test`, without a browser.
 */
import { expect, it } from 'vitest'
import { drawBar } from './drawBar'

const REPS = [{ start: 1, bottom: 2, end: 3 }]

/** What landed on the canvas for this frame. */
function drawn(points: ({ x: number; y: number } | null)[], frame: number) {
  const steps: string[] = []
  const ctx = {
    canvas: { width: 100, height: 200 },
    setLineDash: () => {},
    beginPath: () => {},
    stroke: () => {},
    fill: () => {},
    moveTo: (x: number, y: number) => steps.push(`from ${x},${y}`),
    lineTo: (x: number, y: number) => steps.push(`to ${x},${y}`),
    arc: (x: number, y: number) => steps.push(`dot ${x},${y}`),
  }
  const canvas = { getContext: () => ctx } as unknown as HTMLCanvasElement
  drawBar(canvas, { plate: 20, points }, REPS, frame)
  return steps
}

const PATH = [{ x: 0, y: 0 }, { x: 50, y: 40 }, null, { x: 54, y: 90 }, null]

it('draws an upright line, the path of the rep and a dot', () => {
  const lines = ['from 50,30', 'to 50,100', 'from 50,40', 'to 50,40', 'to 54,90']
  expect(drawn(PATH, 3)).toEqual([...lines, 'dot 54,90'])
  // The plate was hidden in this frame.
  expect(drawn(PATH, 2)).toEqual(lines)
})

it('draws nothing between two reps, or when the plate was never seen', () => {
  expect(drawn(PATH, 0)).toEqual([])
  expect(drawn([null, null, null, null], 2)).toEqual([])
  expect(() => drawBar(null, { plate: 1, points: [] }, REPS, 1)).not.toThrow()
})
