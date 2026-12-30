/**
 * Purpose: Unit tests for pose.worker.ts.
 * How it works: It sends the worker messages the way the browser would and collects the replies,
 * with a stand-in for the model. Runs with `pnpm test`, without a browser.
 */
import type { PoseLandmarker } from '@mediapipe/tasks-vision'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadPoseLandmarker } from './landmarker'
import type { PoseReply, PoseRequest } from './messages'

vi.mock('./landmarker', () => ({ loadPoseLandmarker: vi.fn() }))

const nose = { x: 0.5, y: 0.1, z: 0, visibility: 0.9 }
const detectForVideo = vi.fn()
const close = vi.fn()
const bitmap = { close } as unknown as ImageBitmap

const postMessage = vi.fn<(reply: PoseReply) => void>()
const worker: {
  postMessage: typeof postMessage
  onmessage?: (event: { data: PoseRequest }) => void
} = { postMessage }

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
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe('the pose worker', () => {
  it('loads a model and says where it runs', async () => {
    expect(await ask({ type: 'load', variant: 'lite' })).toEqual({
      type: 'loaded',
      delegate: 'GPU',
    })
    expect(loadPoseLandmarker).toHaveBeenCalledWith('lite')
  })

  it('finds the joints in a frame and frees its memory', async () => {
    await ask({ type: 'load', variant: 'full' })
    detectForVideo.mockReturnValue({ landmarks: [[nose]] })
    expect(await ask({ type: 'detect', bitmap, timestampMs: 33 })).toEqual({
      type: 'detected',
      landmarks: [nose],
      ms: expect.any(Number),
    })
    expect(detectForVideo).toHaveBeenCalledWith(bitmap, 33)
    expect(close).toHaveBeenCalledOnce()
  })

  it('gives null when there is nobody in the frame', async () => {
    await ask({ type: 'load', variant: 'full' })
    detectForVideo.mockReturnValue({ landmarks: [] })
    expect(await ask({ type: 'detect', bitmap, timestampMs: 0 })).toMatchObject({ landmarks: null })
  })

  it('answers with the reason when something goes wrong', async () => {
    expect(await ask({ type: 'detect', bitmap, timestampMs: 0 })).toEqual({
      type: 'failed',
      message: 'The pose model has not loaded yet.',
    })
  })
})
