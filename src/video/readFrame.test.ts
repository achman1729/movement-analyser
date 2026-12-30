/**
 * Purpose: Unit tests for readFrame.ts.
 * How it works: A stand-in for the video jumps to any time at once, and can keep quiet about new
 * pictures as some browsers do. Runs with `pnpm test`, without a browser.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createFrameReader } from './readFrame'

const drawImage = vi.fn()
const canvas = { width: 0, height: 0, getContext: vi.fn() }

/**
 * A video that jumps to any time at once, and then sends this event. It only announces new pictures
 * when `announces` is on.
 */
function fakeVideo(videoWidth: number, videoHeight: number, announces = true, event = 'seeked') {
  const video = Object.assign(new EventTarget(), {
    videoWidth,
    videoHeight,
    requestVideoFrameCallback: (callback: (now: number, frame: { mediaTime: number }) => void) => {
      if (announces) callback(0, { mediaTime: 0.5 })
    },
  })
  Object.defineProperty(video, 'currentTime', {
    set: () => queueMicrotask(() => video.dispatchEvent(new Event(event))),
  })
  return video as unknown as HTMLVideoElement
}

beforeEach(() => {
  vi.useFakeTimers()
  canvas.getContext.mockReturnValue({ drawImage })
  vi.stubGlobal('document', { createElement: () => canvas })
  vi.stubGlobal('createImageBitmap', () => Promise.resolve('picture'))
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe('createFrameReader', () => {
  it('reads the picture and says when it starts', async () => {
    const video = fakeVideo(540, 960)
    expect(await createFrameReader(video)(0.51)).toEqual({ bitmap: 'picture', start: 0.5 })
    expect(drawImage).toHaveBeenCalledWith(video, 0, 0, 540, 960)
  })

  it('shrinks a big video', () => {
    createFrameReader(fakeVideo(2160, 3840))
    expect(canvas).toMatchObject({ width: 720, height: 1280 })
  })

  it('waits less once the browser has kept quiet three times', async () => {
    const read = createFrameReader(fakeVideo(540, 960, false))
    const waits: number[] = []
    for (let i = 0; i < 4; i++) {
      const started = Date.now()
      const picture = read(i)
      await vi.runAllTimersAsync()
      expect((await picture).start).toBeNull()
      waits.push(Date.now() - started)
    }
    expect(waits).toEqual([250, 250, 250, 30])
  })

  it('gives up when the player stops at a damaged picture', async () => {
    const video = fakeVideo(540, 960, true, 'error')
    await expect(createFrameReader(video)(0.5)).rejects.toThrow('This video is damaged')
  })

  it('gives up when the player had already stopped', async () => {
    const video = Object.assign(fakeVideo(540, 960), { error: { code: 3 } })
    await expect(createFrameReader(video)(0.5)).rejects.toThrow('This video is damaged')
  })

  it('says so when it gets no canvas', () => {
    canvas.getContext.mockReturnValue(null)
    expect(() => createFrameReader(fakeVideo(540, 960))).toThrow('could not create a canvas')
  })
})
