/**
 * Purpose: Unit tests for analyseVideo.ts.
 * How it works: It analyses a pretend video of ten frames, with stand-ins for the pose worker and
 * the opened video. Runs with `pnpm test`, without a browser.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { analyseVideo } from './analyseVideo'
import { openVideo } from './openVideo'

const pose = vi.hoisted(() => ({ load: vi.fn(), detect: vi.fn(), stop: vi.fn() }))
vi.mock('../pose/poseClient', () => ({
  PoseClient: class {
    load = pose.load
    detect = pose.detect
    stop = pose.stop
  },
}))
vi.mock('./openVideo', () => ({ openVideo: vi.fn() }))

const bitmap = {} as ImageBitmap
const file = new File([], 'squat.mp4')
const source = { read: vi.fn(), method: vi.fn(), stop: vi.fn() }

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

const options = { variant: 'full', fps: 10, view: 'side', onFrame: vi.fn() } as const

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(openVideo).mockResolvedValue(source)
  source.read.mockImplementation((index: number) => Promise.resolve({ bitmap, start: index / 10 }))
  source.method.mockReturnValue('decoder')
  pose.load.mockResolvedValue('GPU')
  pose.detect.mockResolvedValue({
    landmarks: [{ x: 0.5, y: 0.5, visibility: 1 }],
    back: null,
    ms: 20,
  })
})

describe('analyseVideo', () => {
  it('collects the joints of every frame and shows the progress', async () => {
    // The first frame warms the model up, and nobody is in it.
    pose.detect.mockResolvedValueOnce({ landmarks: null, back: null, ms: 900 })
    const video = fakeVideo()
    const { recording, timing } = await analyseVideo(
      video,
      file,
      options,
      new AbortController().signal,
    )

    const skeleton = { nose: { x: 50, y: 100, visibility: 1 } }
    expect(recording).toEqual({
      clip: 'squat.mp4',
      view: 'side',
      model: 'mediapipe-full',
      fps: 10,
      width: 100,
      height: 200,
      frames: [null, ...Array(9).fill(skeleton)],
    })
    expect(timing).toMatchObject({
      delegate: 'GPU',
      modelMs: 20,
      readMethod: 'decoder',
      repeats: 0,
    })
    expect(options.onFrame).toHaveBeenCalledTimes(10)
    expect(options.onFrame).toHaveBeenLastCalledWith(10, 10, skeleton)
    expect(pose.detect.mock.calls.map(([, time]) => time)).toEqual(
      Array.from({ length: 10 }, (_, i) => i * 100),
    )
    // It asks for a moment inside each frame, in order.
    const times = vi.mocked(openVideo).mock.calls[0][2]
    expect(times.map((time) => Math.floor(time * 10))).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])
    expect(video.currentTime).toBe(0)
    expect(pose.stop).toHaveBeenCalledOnce()
    expect(source.stop).toHaveBeenCalledOnce()
  })

  it('adds the line of the back in a side view, and only asks for it there', async () => {
    pose.detect.mockResolvedValue({ landmarks: [], back: [{ x: 0.2, y: 0.5 }, null], ms: 20 })
    const { signal } = new AbortController()
    const { recording } = await analyseVideo(fakeVideo(), file, options, signal)
    expect(recording.frames[0]).toEqual({ back: [{ x: 20, y: 100 }, null] })
    expect(pose.load).toHaveBeenLastCalledWith('full', true)
    await analyseVideo(fakeVideo(), file, { ...options, view: 'front' }, signal)
    expect(pose.load).toHaveBeenLastCalledWith('full', false)
  })

  it('counts pictures it read twice, but not ones the browser said nothing about', async () => {
    const starts = [0, 0, 0.2, 0.2, null, null, 0.6, 0.7, 0.8, 0.9]
    for (const start of starts) source.read.mockResolvedValueOnce({ bitmap, start })
    const { timing } = await analyseVideo(fakeVideo(), file, options, new AbortController().signal)
    expect(timing.repeats).toBe(2)
  })

  it('stops straight away when cancelled', async () => {
    const controller = new AbortController()
    // The model never finishes loading, so only Cancel can end this.
    pose.load.mockReturnValue(new Promise(() => {}))
    const run = analyseVideo(fakeVideo(), file, options, controller.signal)
    // By then it has opened the video, and is waiting for the model.
    await vi.waitFor(() => expect(pose.load).toHaveBeenCalled())
    controller.abort()
    await expect(run).rejects.toThrow('aborted')
    expect(pose.stop).toHaveBeenCalledOnce()
    expect(source.stop).toHaveBeenCalledOnce()
  })

  it('stops when cancelled while the video is still opening', async () => {
    const controller = new AbortController()
    const run = analyseVideo(fakeVideo(), file, options, controller.signal)
    controller.abort()
    await expect(run).rejects.toThrow('aborted')
    expect(pose.load).not.toHaveBeenCalled()
    expect(source.stop).toHaveBeenCalledOnce()
  })

  it.each([{ videoWidth: 0 }, { videoHeight: 0 }, { duration: Infinity }])(
    'refuses a video with %o',
    async (changes) => {
      const run = analyseVideo(fakeVideo(changes), file, options, new AbortController().signal)
      await expect(run).rejects.toThrow('no size or length')
    },
  )

  it('refuses a video that says it is very long, before it lists all the frames', async () => {
    const run = analyseVideo(
      fakeVideo({ duration: 601 }),
      file,
      options,
      new AbortController().signal,
    )
    await expect(run).rejects.toThrow('longer than 10 minutes')
    expect(openVideo).not.toHaveBeenCalled()
  })
})
