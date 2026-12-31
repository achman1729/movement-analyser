/**
 * Purpose: Unit tests for clean.ts.
 * How it works: It hides a joint for a while in a made-up set, and shakes it. At the end it cleans
 * the saved recording of the drawn squat. Runs with `pnpm test`, without a browser.
 */
import { describe, expect, it } from 'vitest'
import drawnSquat from '/fixtures/drawn-squat-3s.json?raw'
import { angleDeg } from './geometry'
import { cleanFrames } from './clean'
import { recordingFromJson } from './recording'
import type { Skeleton } from './types'

/** Two seconds of a hip that moves one pixel down in each frame. */
const steady = () =>
  Array.from({ length: 60 }, (_, i): Skeleton | null => ({
    leftHip: { x: 50, y: 100 + i, visibility: 0.9 },
  }))

/** Hides the hip from one frame up to another. */
function hide(from: number, to: number) {
  const frames = steady()
  // A guess of the model, far away from the real place.
  frames.fill({ leftHip: { x: 0, y: 0, visibility: 0.3 } }, from, to)
  return cleanFrames(frames, 30)
}

describe('cleanFrames', () => {
  it('bridges a gap of a quarter of a second', () => {
    hide(20, 28).forEach((skeleton, i) => {
      expect(skeleton?.leftHip?.x).toBeCloseTo(50, 0)
      expect(skeleton?.leftHip?.y).toBeCloseTo(100 + i, 0)
      expect(skeleton?.leftHip?.visibility).toBeCloseTo(0.9)
    })
  })

  it('leaves a longer gap empty, and one at the start or the end', () => {
    const empty = (frames: (Skeleton | null)[]) =>
      frames.flatMap((skeleton, i) => (skeleton === null ? [i] : []))
    expect(empty(hide(20, 29))).toEqual([20, 21, 22, 23, 24, 25, 26, 27, 28])
    expect(empty(hide(0, 2))).toEqual([0, 1])
    expect(empty(hide(58, 60))).toEqual([58, 59])
  })

  it('bridges frames where nobody was found, and keeps the line of the back', () => {
    const frames = steady()
    const back = [{ x: 1, y: 2 }]
    frames[10] = null
    frames[11] = { ...frames[11], back }
    const clean = cleanFrames(frames, 30)
    expect(clean[10]?.leftHip?.y).toBeCloseTo(110, 0)
    expect(clean[10]?.back).toBeUndefined()
    expect(clean[11]?.back).toEqual(back)
  })

  it('takes out the shaking', () => {
    const frames = steady().map((skeleton, i): Skeleton => {
      const hip = skeleton!.leftHip!
      return { leftHip: { ...hip, x: hip.x + (i % 2 ? 3 : -3) } }
    })
    for (const skeleton of cleanFrames(frames, 30).slice(5, 55)) {
      expect(Math.abs(skeleton!.leftHip!.x - 50)).toBeLessThan(0.3)
    }
  })

  it('keeps the depth and the moment of a real recording', () => {
    const { frames, fps } = recordingFromJson(drawnSquat)
    const lowest = (set: (Skeleton | null)[]) => {
      const knees = set.map((skeleton) => {
        const { rightHip, rightKnee, rightAnkle } = skeleton!
        return angleDeg(rightHip!, rightKnee!, rightAnkle!)
      })
      const knee = Math.min(...knees)
      return { knee, frame: knees.indexOf(knee) }
    }
    const before = lowest(frames)
    const after = lowest(cleanFrames(frames, fps))
    expect(Math.abs(after.knee - before.knee)).toBeLessThan(3)
    expect(Math.abs(after.frame - before.frame)).toBeLessThan(3)
  })
})
