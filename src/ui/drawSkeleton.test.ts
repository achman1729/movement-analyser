/**
 * Purpose: Unit tests for drawSkeleton.ts.
 * How it works: It draws on a pretend canvas that writes down every line and dot. Runs with
 * `pnpm test`, without a browser.
 */
import { describe, expect, it, vi } from 'vitest'
import type { Joint, Skeleton } from '../engine/types'
import { drawSkeleton, showSkeleton, visibilityColor } from './drawSkeleton'

const joint = (x: number, y: number, visibility = 0.9): Joint => ({ x, y, visibility })

/** Draws a skeleton and gives back what landed on the canvas. */
function drawn(skeleton: Skeleton) {
  const lines: string[] = []
  const dots: string[] = []
  let cleared = 0
  let from = ''
  const ctx = {
    canvas: { width: 1000, height: 500 },
    fillStyle: '',
    clearRect: () => cleared++,
    beginPath: () => {},
    moveTo: (x: number, y: number) => (from = `${x},${y}`),
    lineTo: (x: number, y: number) => lines.push(`${from} to ${x},${y}`),
    arc(x: number, y: number) {
      from = `${x},${y}`
    },
    fill() {
      dots.push(`${from} ${this.fillStyle}`)
    },
    stroke: () => {},
  }
  drawSkeleton(ctx as unknown as CanvasRenderingContext2D, skeleton)
  return { lines, dots, cleared }
}

describe('visibilityColor', () => {
  it('goes from green to amber to red', () => {
    expect(visibilityColor(0.75)).toBe('#22c55e')
    expect(visibilityColor(0.5)).toBe('#f59e0b')
    expect(visibilityColor(0.49)).toBe('#ef4444')
  })
})

describe('drawSkeleton', () => {
  it('wipes the last drawing, then draws a line and two dots', () => {
    const { lines, dots, cleared } = drawn({ leftHip: joint(10, 20), leftKnee: joint(30, 40) })
    expect(cleared).toBe(1)
    expect(lines).toEqual(['10,20 to 30,40'])
    expect(dots).toEqual(['10,20 #22c55e', '30,40 #22c55e'])
  })

  it('draws a dot but no line for a joint that is hard to see', () => {
    const { lines, dots } = drawn({ leftHip: joint(10, 20), leftKnee: joint(30, 40, 0.2) })
    expect(lines).toEqual([])
    expect(dots).toEqual(['10,20 #22c55e', '30,40 #ef4444'])
  })

  it('draws the line of the back, with a gap where a point is missing', () => {
    const { lines, dots } = drawn({
      back: [{ x: 1, y: 1 }, { x: 1, y: 2 }, null, { x: 1, y: 4 }, { x: 1, y: 5 }],
    })
    expect(lines).toEqual(['1,1 to 1,2', '1,4 to 1,5'])
    expect(dots).toEqual([])
  })

  it('skips a joint that is missing', () => {
    const { lines, dots } = drawn({ leftHip: undefined, leftKnee: joint(30, 40) })
    expect(lines).toEqual([])
    expect(dots).toEqual(['30,40 #22c55e'])
  })
})

describe('showSkeleton', () => {
  /** A canvas whose drawing tools are pretend ones that do nothing. */
  function fakeCanvas() {
    const canvas = { width: 100, height: 50 }
    const ctx = { canvas, clearRect: vi.fn(), beginPath: vi.fn(), stroke: vi.fn() }
    return { canvas: { ...canvas, getContext: () => ctx } as unknown as HTMLCanvasElement, ctx }
  }

  it('draws a skeleton, and only wipes the canvas without one', () => {
    const { canvas, ctx } = fakeCanvas()
    showSkeleton(canvas, null)
    expect(ctx.clearRect).toHaveBeenCalledExactlyOnceWith(0, 0, 100, 50)
    expect(ctx.stroke).not.toHaveBeenCalled()
    showSkeleton(canvas, {})
    expect(ctx.stroke).toHaveBeenCalled()
  })

  it('does nothing while there is no canvas', () => {
    expect(() => showSkeleton(null, {})).not.toThrow()
  })
})
