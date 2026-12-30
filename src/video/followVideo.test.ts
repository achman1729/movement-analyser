/**
 * Purpose: Unit tests for followVideo.ts.
 * How it works: A stand-in for the video lets each test say when a picture appears. Runs with
 * `pnpm test`, without a browser.
 */
import { expect, it, vi } from 'vitest'
import { followVideo, jumpTo } from './followVideo'

/** A pretend video that remembers who wants to know about its next picture. */
class FakeVideo extends EventTarget {
  currentTime = 0
  waiting = new Map<number, VideoFrameRequestCallback>()
  private lastRequest = 0

  requestVideoFrameCallback(callback: VideoFrameRequestCallback) {
    this.waiting.set(++this.lastRequest, callback)
    return this.lastRequest
  }
  cancelVideoFrameCallback(request: number) {
    this.waiting.delete(request)
  }
  /** Shows a picture. Like a browser, it calls back once for each request. */
  show(mediaTime: number) {
    const callbacks = [...this.waiting.values()]
    this.waiting.clear()
    for (const callback of callbacks) callback(0, { mediaTime } as VideoFrameCallbackMetadata)
  }
}

it('reports the current moment, every picture and every jump, until it is stopped', () => {
  const video = new FakeVideo()
  const onTime = vi.fn()
  const stop = followVideo(video as unknown as HTMLVideoElement, onTime)
  video.show(0.1)
  video.show(0.2)
  video.currentTime = 2
  video.dispatchEvent(new Event('seeked'))
  expect(onTime.mock.calls).toEqual([[0], [0.1], [0.2], [2]])

  stop()
  video.show(2.1)
  video.dispatchEvent(new Event('seeked'))
  expect(onTime).toHaveBeenCalledTimes(4)
  expect(video.waiting.size).toBe(0)
})

it('moves the video', () => {
  const video = new FakeVideo()
  jumpTo(video as unknown as HTMLVideoElement, 1.5)
  expect(video.currentTime).toBe(1.5)
})
