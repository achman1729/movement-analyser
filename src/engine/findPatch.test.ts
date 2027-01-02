/**
 * Purpose: Unit tests for findPatch.ts.
 * How it works: It draws a plate with a bright hub at a known spot, and looks for it. Runs with
 * `pnpm test`, without a browser.
 */
import { describe, expect, it } from 'vitest'
import { cutPatch, findPatch, toGrey, type GreyPicture } from './findPatch'

/** A dark plate with a light ring and hub around this spot, on a background that gets lighter. */
function plateAt(centreX: number, centreY: number, size = 60, light = 1): GreyPicture {
  const grey = new Float32Array(size * size)
  grey.forEach((_, i) => {
    // The middle of a pixel is half a pixel past its edge.
    const x = (i % size) + 0.5
    const y = Math.floor(i / size) + 0.5
    const distance = Math.hypot(x - centreX, y - centreY)
    const plate = 60 + 50 * Math.cos(distance / 2)
    grey[i] = light * (distance < 10 ? plate : 120 + x)
  })
  return { width: size, height: size, grey }
}

const patch = cutPatch(plateAt(30, 30), 20)!

describe('findPatch', () => {
  it.each([
    [30, 30],
    [22.3, 37.6],
    [41.5, 18.2],
  ])('finds the plate at %s, %s', (x, y) => {
    const found = findPatch(plateAt(x, y), [patch])
    expect(found.x).toBeCloseTo(x, 0)
    expect(Math.hypot(found.x - x, found.y - y)).toBeLessThan(0.3)
    expect(found.score).toBeGreaterThan(0.8)
  })

  it('does not mind when the light changes', () => {
    const found = findPatch(plateAt(25, 35, 60, 0.5), [patch, patch])
    expect(found).toMatchObject({ x: expect.closeTo(25, 1), y: expect.closeTo(35, 1) })
    expect(found.score).toBeCloseTo(1)
  })

  it('copes with a plate at the edge of the picture', () => {
    expect(findPatch(plateAt(10, 50), [patch])).toMatchObject({
      x: expect.closeTo(10, 0),
      y: expect.closeTo(50, 0),
    })
    expect(findPatch(plateAt(50, 10), [patch])).toMatchObject({
      x: expect.closeTo(50, 0),
      y: expect.closeTo(10, 0),
    })
  })

  it('finds nothing on an even background', () => {
    const empty = { width: 30, height: 30, grey: new Float32Array(900).fill(80) }
    expect(findPatch(empty, [patch]).score).toBe(0)
    expect(cutPatch(empty, 20)).toBeNull()
  })
})

it('turns colours into grey', () => {
  const data = new Uint8ClampedArray([255, 255, 255, 255, 0, 255, 0, 255])
  const { width, height, grey } = toGrey({ data, width: 2, height: 1 } as ImageData)
  expect([width, height]).toEqual([2, 1])
  expect(grey[0]).toBeCloseTo(255)
  expect(grey[1]).toBeCloseTo(149.685)
})
