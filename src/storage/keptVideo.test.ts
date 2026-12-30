/**
 * Purpose: Unit tests for keptVideo.ts.
 * How it works: fake-indexeddb stands in for the browser's storage, and a list in memory for each
 * tab. Runs with `pnpm test`, without a browser.
 */
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { log } from '../log/log'
import { forgetVideo, keepVideo, keptVideo } from './keptVideo'

/** A video by name. The storage doesn't look inside it. */
const video = (name: string) => ({ name }) as File

/** Continues in a new tab, and returns a function that goes back to it later. */
function openTab() {
  const kept = new Map<string, string>()
  const enter = () =>
    vi.stubGlobal('sessionStorage', {
      getItem: (name: string) => kept.get(name) ?? null,
      setItem: (name: string, value: string) => kept.set(name, value),
    })
  enter()
  return enter
}

beforeEach(() => {
  vi.stubGlobal('indexedDB', new IDBFactory())
  openTab()
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('the kept video', () => {
  it('is the last one chosen in this tab', async () => {
    expect(await keptVideo()).toBeNull()
    await keepVideo(video('first'))
    await keepVideo(video('second'))
    expect(await keptVideo()).toEqual(video('second'))
  })

  it('is gone once forgotten', async () => {
    await keepVideo(video('squat'))
    await forgetVideo()
    expect(await keptVideo()).toBeNull()
  })

  it('belongs to one tab, and other tabs delete it after a day', async () => {
    const backToFirst = openTab()
    await keepVideo(video('squat'))

    const backToSecond = openTab()
    expect(await keptVideo()).toBeNull()
    backToFirst()
    expect(await keptVideo()).toEqual(video('squat'))

    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 25 * 60 * 60 * 1000)
    // The first tab is still open, so its own video stays, however old.
    expect(await keptVideo()).toEqual(video('squat'))
    backToSecond()
    await keptVideo()
    backToFirst()
    expect(await keptVideo()).toBeNull()
  })

  it('is lost when the storage does not work, without an error', async () => {
    vi.stubGlobal('indexedDB', {
      open() {
        const request = { onerror: () => {} }
        queueMicrotask(() => request.onerror())
        return request
      },
    })
    const warn = vi.spyOn(log, 'warn').mockImplementation(() => {})
    await keepVideo(video('squat'))
    expect(await keptVideo()).toBeNull()
    expect(warn).toHaveBeenCalledWith('video storage failed', expect.any(Error))
  })
})
