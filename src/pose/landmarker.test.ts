/**
 * Purpose: Unit tests for landmarker.ts.
 * How it works: MediaPipe, the browser and the model file are stand-ins here, so each way of
 * failing can be tried. The browser tests run the real ones. Runs with `pnpm test`.
 */
import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { log } from '../log/log'

vi.mock('@mediapipe/tasks-vision', () => ({
  FilesetResolver: { forVisionTasks: vi.fn() },
  PoseLandmarker: { createFromOptions: vi.fn() },
}))

const create = vi.mocked(PoseLandmarker.createFromOptions)
const model = { detectForVideo: vi.fn() } as unknown as PoseLandmarker

/** What the browser answers when the app asks for WebGL. */
let webGl: object | null
/** What the server answers when the app asks for the model file. */
let answer: Response

beforeEach(() => {
  webGl = { isContextLost: () => true }
  answer = new Response(null, { headers: { 'content-type': 'application/octet-stream' } })
  vi.stubGlobal('self', { location: { origin: 'http://localhost' } })
  vi.stubGlobal(
    'OffscreenCanvas',
    class {
      getContext = () => webGl
    },
  )
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(answer)),
  )
  vi.mocked(FilesetResolver.forVisionTasks).mockResolvedValue({
    wasmLoaderPath: 'loader.js',
    wasmBinaryPath: 'runtime.wasm',
  })
  create.mockReset().mockResolvedValue(model)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

/** Loads the file afresh, because it reads the page's address as soon as it's imported. */
async function load() {
  const { loadPoseLandmarker } = await import('./landmarker')
  return loadPoseLandmarker('full', true)
}

describe('loadPoseLandmarker', () => {
  it('starts the chosen model on the graphics card', async () => {
    const loaded = await load()
    expect(loaded).toMatchObject({ landmarker: model, delegate: 'GPU' })
    expect(loaded.isLost()).toBe(true)
    expect(create).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ wasmLoaderPath: 'loader.js?GPU' }),
      expect.objectContaining({
        baseOptions: {
          modelAssetPath: 'http://localhost/models/pose_landmarker_full.task',
          delegate: 'GPU',
        },
        runningMode: 'VIDEO',
        outputSegmentationMasks: true,
      }),
    )
  })

  it('falls back to the processor when the graphics card fails', async () => {
    const warn = vi.spyOn(log, 'warn').mockImplementation(() => {})
    create.mockRejectedValueOnce(new Error('no GPU'))
    const loaded = await load()
    expect(loaded).toMatchObject({ landmarker: model, delegate: 'CPU' })
    expect(loaded.isLost()).toBe(true)
    expect(create).toHaveBeenCalledTimes(2)
    expect(warn).toHaveBeenCalledOnce()
  })

  it('says so when WebGL is off', async () => {
    webGl = null
    await expect(load()).rejects.toThrow('MediaPipe needs WebGL')
  })

  it.each([
    ['the server has no such file', new Response(null, { status: 404 })],
    [
      'Vite answers with the web page',
      new Response(null, { headers: { 'content-type': 'text/html' } }),
    ],
  ])('says how to get the model when %s', async (_case, response) => {
    answer = response
    await expect(load()).rejects.toThrow('Run "pnpm models"')
  })
})
