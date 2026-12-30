/**
 * Purpose: Unit tests for poseClient.ts.
 * How it works: A stand-in for the browser's Worker answers each message with a reply the test
 * chose. Runs with `pnpm test`, without a browser.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { currentSession } from '../log/log'
import type { PoseReply } from './messages'
import { PoseClient } from './poseClient'

const terminate = vi.fn()
const postMessage = vi.fn()
/** What the worker does with the next message. */
let react: (worker: FakeWorker) => void

class FakeWorker {
  onmessage?: (event: { data: PoseReply }) => void
  onerror?: (event: { message: string }) => void
  terminate = terminate
  postMessage(...sent: unknown[]) {
    postMessage(...sent)
    react(this)
  }
}

/** Makes the worker send this reply. */
const replyWith = (data: PoseReply) => {
  react = (worker) => worker.onmessage?.({ data })
}

const bitmap = {} as ImageBitmap

beforeEach(() => vi.stubGlobal('Worker', FakeWorker))
afterEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe('PoseClient', () => {
  it('loads a model', async () => {
    replyWith({ type: 'loaded', delegate: 'CPU' })
    expect(await new PoseClient().load('heavy', true)).toBe('CPU')
    expect(postMessage).toHaveBeenCalledWith(
      { type: 'load', variant: 'heavy', traceBack: true, session: currentSession() },
      [],
    )
  })

  it('hands the picture over to the worker and gives back the joints', async () => {
    const reply: PoseReply = { type: 'detected', landmarks: [{ x: 0, y: 1 }], back: null, ms: 12 }
    replyWith(reply)
    expect(await new PoseClient().detect(bitmap, 33)).toEqual(reply)
    expect(postMessage).toHaveBeenCalledWith({ type: 'detect', bitmap, timestampMs: 33 }, [bitmap])
  })

  it('passes on what went wrong in the worker', async () => {
    replyWith({ type: 'failed', message: 'model failed', stack: 'at the worker' })
    await expect(new PoseClient().load('full', false)).rejects.toMatchObject({
      message: 'model failed',
      stack: 'at the worker',
    })
  })

  it('refuses a reply that does not fit the question', async () => {
    replyWith({ type: 'detected', landmarks: null, back: null, ms: 0 })
    await expect(new PoseClient().load('full', false)).rejects.toThrow('Unexpected reply: detected')
    replyWith({ type: 'loaded', delegate: 'GPU' })
    await expect(new PoseClient().detect(bitmap, 0)).rejects.toThrow('Unexpected reply: loaded')
  })

  it.each([
    ['Script error.', 'Script error.'],
    // Browsers don't always say what went wrong.
    ['', 'The pose worker could not start.'],
  ])('fails when the worker breaks down with "%s"', async (message, expected) => {
    react = (worker) => worker.onerror?.({ message })
    await expect(new PoseClient().load('full', false)).rejects.toThrow(expected)
  })

  it('stops the worker', () => {
    new PoseClient().stop()
    expect(terminate).toHaveBeenCalledOnce()
  })
})
