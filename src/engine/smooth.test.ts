/**
 * Purpose: Unit tests for smooth.ts.
 * How it works: It smooths made-up movements, where the right answer is known. Runs with
 * `pnpm test`, without a browser.
 */
import { describe, expect, it } from 'vitest'
import { smooth } from './smooth'

/** A wave with this many swings per second, for four seconds at 30 frames per second. */
const wave = (hz: number) =>
  Array.from({ length: 120 }, (_, i) => Math.sin((2 * Math.PI * hz * i) / 30))
/** The largest value in the middle of a list, away from the ends. */
const swing = (values: number[]) => Math.max(...values.slice(30, 90).map(Math.abs))

describe('smooth', () => {
  it('keeps a slow movement, and takes out fast shaking', () => {
    // A quick squat takes two seconds.
    expect(swing(smooth(wave(0.5), 30))).toBeCloseTo(1, 2)
    expect(swing(smooth(wave(13), 30))).toBeLessThan(0.02)
  })

  it('takes out about 30% right at 6 swings per second, as a 6 Hz filter should', () => {
    // At this speed the frames hardly ever meet the top of a swing, so compare the overall size.
    const size = (values: number[]) => Math.hypot(...values.slice(30, 90))
    expect(size(smooth(wave(6.1), 30)) / size(wave(6.1))).toBeCloseTo(0.7, 1)
  })

  it('leaves the bottom of a squat at the same frame', () => {
    const hip = Array.from({ length: 90 }, (_, i) => Math.exp(-(((i - 41) / 12) ** 2)))
    const smoothed = smooth(hip, 30)
    expect(smoothed.indexOf(Math.max(...smoothed))).toBe(41)
  })

  it('follows a steady movement up to both ends', () => {
    const line = Array.from({ length: 40 }, (_, i) => 100 + 3 * i)
    smooth(line, 30).forEach((value, i) => expect(value).toBeCloseTo(line[i], 0))
  })

  it('copes with lists too short to smooth', () => {
    expect(smooth([], 30)).toEqual([])
    expect(smooth([5], 30)).toEqual([5])
    expect(smooth([5, 5], 30).map(Math.round)).toEqual([5, 5])
  })
})
