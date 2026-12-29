/**
 * Purpose: Unit tests for analyseVideo.ts.
 * How it works: It analyses a pretend video of ten frames, with stand-ins for the pose worker and
 * the frame reader. Runs with `pnpm test`, without a browser.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { analyseVideo } from './analyseVideo'
import { createFrameReader } from './readFrame'

const pose = vi.hoisted(() => ({ load: vi.fn(), detect: vi.fn(), stop: vi.fn() }))
vi.mock('../pose/poseClient', () => ({
  PoseClient: class {
    load = pose.load
    detect = pose.detect
    stop = pose.stop
  },
}))
vi.mock('./readFrame', () => ({ createFrameReader: vi.fn() }))

const bitmap = {} as ImageBitmap
const readFrame = vi.fn()

/** A pretend video of one second, unless told otherwise. */
const fakeVideo = (changes = {}) =>
  ({
    videoWidth: 100,
    videoHeight: 200,
    duration: 1,
    currentTime: 0.7,
    pause: vi.fn(),
    ...changes,
  }) as unknown as HTMLVideoElement

const options = { variant: 'full', fps: 10, onFrame: vi.fn() } as const

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(createFrameReader).mockReturnValue(readFrame)
  readFrame.mockImplementation((time: number) => Promise.resolve({ bitmap, start: time }))
  pose.load.mockResolvedValue('GPU')
  pose.detect.mockResolvedValue({ landmarks: [{ x: 0.5, y: 0.5, visibility: 1 }], ms: 20 })
})

describe('analyseVideo', () => {
  it('collects the joints of every frame and shows the progress', async () => {
    // The first frame warms the model up, and nobody is in it.
    pose.detect.mockResolvedValueOnce({ landmarks: null, ms: 900 })
    const video = fakeVideo()
    const { recording, timing } = await analyseVideo(video, options, new AbortController().signal)

    const skeleton = { nose: { x: 50, y: 100, visibility: 1 } }
    expect(recording).toEqual({ fps: 10, frames: [null, ...Array(9).fill(skeleton)] })
    expect(timing).toMatchObject({ delegate: 'GPU', modelMs: 20, repeats: 0 })
    expect(options.onFrame).toHaveBeenCalledTimes(10)
    expect(options.onFrame).toHaveBeenLastCalledWith(10, 10, skeleton)
    expect(pose.detect.mock.calls.map(([, time]) => time)).toEqual(
      Array.from({ length: 10 }, (_, i) => i * 100),
    )
    expect(video.currentTime).toBe(0)
    expect(pose.stop).toHaveBeenCalledOnce()
  })

  it('counts pictures it read twice, but not ones the browser said nothing about', async () => {
    const starts = [0, 0, 0.2, 0.2, null, null, 0.6, 0.7, 0.8, 0.9]
    for (const start of starts) readFrame.mockResolvedValueOnce({ bitmap, start })
    const { timing } = await analyseVideo(fakeVideo(), options, new AbortController().signal)
    expect(timing.repeats).toBe(2)
  })

  it('stops straight away when cancelled', async () => {
    const controller = new AbortController()
    // The model never finishes loading, so only Cancel can end this.
    pose.load.mockReturnValue(new Promise(() => {}))
    const run = analyseVideo(fakeVideo(), options, controller.signal)
    controller.abort()
    await expect(run).rejects.toThrow('aborted')
    expect(pose.stop).toHaveBeenCalledOnce()
  })

  it.each([{ videoWidth: 0 }, { videoHeight: 0 }, { duration: Infinity }])(
    'refuses a video with %o',
    async (changes) => {
      const run = analyseVideo(fakeVideo(changes), options, new AbortController().signal)
      await expect(run).rejects.toThrow('no size or length')
    },
  )
})
