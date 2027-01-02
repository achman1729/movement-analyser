/**
 * Purpose: Unit tests for pastSets.ts.
 * How it works: fake-indexeddb stands in for the browser's storage. Runs with `pnpm test`, without a
 * browser.
 */
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Recording } from '../engine/recording'
import { keepVideo, keptVideo } from './keptVideo'
import { deleteSet, keepSet, listSets, openSet, replaceSet } from './pastSets'

/** A set of one frame with nobody in it. */
const set = (clip: string): Recording => ({
  clip,
  exercise: 'squat',
  view: 'side',
  model: 'mediapipe-full',
  fps: 30,
  width: 720,
  height: 1280,
  frames: [null],
})

beforeEach(() => vi.stubGlobal('indexedDB', new IDBFactory()))
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('keeps sets until you delete them, the newest first', async () => {
  const now = vi.spyOn(Date, 'now')
  now.mockReturnValue(1000)
  expect(await keepSet(set('monday.mp4'))).toEqual([1000, 'monday.mp4'])
  now.mockReturnValue(2000)
  await keepSet(set('friday.mp4'))
  expect(await listSets()).toEqual([
    [2000, 'friday.mp4'],
    [1000, 'monday.mp4'],
  ])

  expect(await openSet([1000, 'monday.mp4'])).toEqual(set('monday.mp4'))
  await replaceSet([1000, 'monday.mp4'], { ...set('monday.mp4'), fps: 60 })
  expect(await replaceSet(null, set('sunday.mp4'))).toBeNull()
  expect(await openSet([1000, 'monday.mp4'])).toMatchObject({ fps: 60 })
  expect(await listSets()).toHaveLength(2)
  await deleteSet([1000, 'monday.mp4'])
  expect(await openSet([1000, 'monday.mp4'])).toBeNull()
  expect(await listSets()).toEqual([[2000, 'friday.mp4']])
})

it('works on a device that already kept a video before there were past sets', async () => {
  const opening = indexedDB.open('movement-analyser', 1)
  await new Promise<void>((resolve) => {
    opening.onupgradeneeded = () => opening.result.createObjectStore('chosen-videos')
    opening.onsuccess = () => resolve()
  })
  opening.result.close()
  vi.stubGlobal('sessionStorage', { getItem: () => 'tab 1', setItem: () => {} })

  await keepVideo({ name: 'squat' } as File)
  expect(await keptVideo()).toEqual({ name: 'squat' })
  expect(await keepSet(set('squat.mp4'))).not.toBeNull()
})

it('says so when the storage does not work', async () => {
  vi.stubGlobal('indexedDB', undefined)
  expect(await keepSet(set('squat.mp4'))).toBeNull()
  expect(await listSets()).toEqual([])
})
