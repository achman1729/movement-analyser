/**
 * Purpose: Unit tests for pose.worker.ts.
 * How it works: It sends the worker messages the way the browser would and collects the replies,
 * with a stand-in for the model. Runs with `pnpm test`, without a browser.
 */
import type { PoseLandmarker } from '@mediapipe/tasks-vision'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { JointName } from '../engine/types'
import { loadPoseLandmarker } from './landmarker'
import { MEDIAPIPE_INDEX } from './mapping'
import type { PoseReply, PoseRequest } from './messages'

vi.mock('./landmarker', () => ({ loadPoseLandmarker: vi.fn() }))

/** The visit of the page that started the worker. */
const session = 'the page'
const nose = { x: 0.5, y: 0.1, z: 0, visibility: 0.9 }
const detectForVideo = vi.fn()
/** Whether the browser has taken the graphics card away. */
const isLost = vi.fn()
const close = vi.fn()
const closeResult = vi.fn()
/** What the model gives back for a frame. */
const found = (result: object) => detectForVideo.mockReturnValue({ close: closeResult, ...result })
const bitmap = { close } as unknown as ImageBitmap

const postMessage = vi.fn<(reply: PoseReply) => void>()
const worker: {
  postMessage: typeof postMessage
  addEventListener: () => void
  onmessage?: (event: { data: PoseRequest }) => void
} = { postMessage, addEventListener: vi.fn() }

/** Sends one message and waits for the reply. */
async function ask(data: PoseRequest): Promise<PoseReply> {
  postMessage.mockClear()
  worker.onmessage?.({ data })
  await vi.waitFor(() => expect(postMessage).toHaveBeenCalledOnce())
  return postMessage.mock.calls[0][0]
}

beforeEach(async () => {
  vi.stubGlobal('self', worker)
  // Start each test with a worker that has no model yet.
  vi.resetModules()
  await import('./pose.worker')
  vi.mocked(loadPoseLandmarker).mockResolvedValue({
    landmarker: { detectForVideo } as unknown as PoseLandmarker,
    delegate: 'GPU',
    isLost: isLost.mockReturnValue(false),
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe('the pose worker', () => {
  it('loads a model and says where it runs', async () => {
    expect(await ask({ type: 'load', variant: 'lite', traceBack: true, session })).toEqual({
      type: 'loaded',
      delegate: 'GPU',
    })
    expect(loadPoseLandmarker).toHaveBeenCalledWith('lite', true)
  })

  it('finds the joints in a frame and frees its memory', async () => {
    await ask({ type: 'load', variant: 'full', traceBack: false, session })
    found({ landmarks: [[nose]] })
    expect(await ask({ type: 'detect', bitmap, timestampMs: 33 })).toEqual({
      type: 'detected',
      landmarks: [nose],
      back: null,
      ms: expect.any(Number),
    })
    expect(detectForVideo).toHaveBeenCalledWith(bitmap, 33)
    expect(close).toHaveBeenCalledOnce()
    expect(closeResult).toHaveBeenCalledOnce()
  })

  it('gives null when there is nobody in the frame', async () => {
    await ask({ type: 'load', variant: 'full', traceBack: false, session })
    found({ landmarks: [] })
    expect(await ask({ type: 'detect', bitmap, timestampMs: 0 })).toMatchObject({ landmarks: null })
  })

  it('traces the back in the body mask, on the same scale as the joints', async () => {
    await ask({ type: 'load', variant: 'full', traceBack: true, session })
    // Standing at 60% of the width and facing right, in a mask of 10 by 20 pixels.
    const at = { leftShoulder: [0.6, 0.2], leftHip: [0.6, 0.6], leftHeel: [0.6, 0.9] }
    const landmarks: object[] = []
    for (const [name, [x, y]] of Object.entries({ ...at, leftToe: [0.8, 0.9] })) {
      landmarks[MEDIAPIPE_INDEX[name as JointName]] = { x, y, visibility: 1 }
    }
    // The body starts at the fifth pixel of each row.
    const row = [0, 0, 0, 0, 1, 1, 1, 1, 1, 0]
    const mask = {
      width: 10,
      height: 20,
      getAsFloat32Array: () => Float32Array.from(Array(20).fill(row).flat()),
    }
    found({ landmarks: [landmarks], segmentationMasks: [mask] })
    const reply = await ask({ type: 'detect', bitmap, timestampMs: 0 })
    if (reply.type !== 'detected') throw new Error(reply.type)
    expect(reply.back).toHaveLength(21)
    expect(reply.back?.[0]?.x).toBeCloseTo(0.4)
    expect(reply.back?.[0]?.y).toBeCloseTo(0.2)

    // Without toes it can't tell which way the lifter faces.
    landmarks.length = MEDIAPIPE_INDEX.leftToe
    expect(await ask({ type: 'detect', bitmap, timestampMs: 33 })).toMatchObject({ back: null })
  })

  it('does not trust the answer once the graphics card is gone', async () => {
    await ask({ type: 'load', variant: 'full', traceBack: false, session })
    found({ landmarks: [] })
    isLost.mockReturnValue(true)
    expect(await ask({ type: 'detect', bitmap, timestampMs: 0 })).toEqual({
      type: 'failed',
      message: 'The browser took the graphics card away. Try it again.',
      stack: expect.any(String),
    })
  })

  it('answers with the reason when something goes wrong', async () => {
    expect(await ask({ type: 'detect', bitmap, timestampMs: 0 })).toEqual({
      type: 'failed',
      message: 'The pose model has not loaded yet.',
      stack: expect.stringContaining('pose.worker'),
    })
  })

  it('also passes on a problem that is only a text', async () => {
    vi.mocked(loadPoseLandmarker).mockRejectedValue('no memory')
    const reply = await ask({ type: 'load', variant: 'full', traceBack: false, session })
    expect(reply).toEqual({ type: 'failed', message: 'no memory', stack: undefined })
  })

  it('logs under the visit of the page', async () => {
    const { currentSession } = await import('../log/log')
    await ask({ type: 'load', variant: 'full', traceBack: false, session })
    expect(currentSession()).toBe(session)
  })
})
