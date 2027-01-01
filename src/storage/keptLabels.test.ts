/**
 * Purpose: Unit tests for keptLabels.ts.
 * How it works: A list in memory stands in for the browser's localStorage. Runs with `pnpm test`,
 * without a browser.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { ClipLabels } from '../engine/labels'
import { keepLabels, keptLabels } from './keptLabels'

const CLIP = new File(['a video'], 'squat.mp4')
const LABELS: ClipLabels = { reps: [{ time: 1.5, depth: 'deep' }], knees: [] }
const NONE = { reps: [], knees: [] }
const kept = new Map<string, string>()

beforeEach(() => {
  kept.clear()
  vi.stubGlobal('localStorage', {
    getItem: (name: string) => kept.get(name) ?? null,
    setItem: (name: string, value: string) => kept.set(name, value),
    removeItem: (name: string) => kept.delete(name),
  })
})
afterEach(() => vi.unstubAllGlobals())

it('keeps the labels of each clip', () => {
  keepLabels(CLIP, LABELS)
  expect(keptLabels(CLIP)).toEqual(LABELS)
  // The same name, but another video.
  expect(keptLabels(new File(['a longer video'], 'squat.mp4'))).toEqual(NONE)
})

it('leaves nothing behind when the last label is deleted', () => {
  keepLabels(CLIP, LABELS)
  keepLabels(CLIP, NONE)
  expect(kept.size).toBe(0)
})

it('starts empty when the browser blocks storage', () => {
  const blocked = () => {
    throw new Error('blocked')
  }
  vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked })
  keepLabels(CLIP, LABELS)
  expect(keptLabels(CLIP)).toEqual(NONE)
})
