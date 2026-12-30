/**
 * Purpose: Unit tests for decodeFrames.ts.
 * How it works: Mediabunny is replaced by a stand-in with one pretend video. The Playwright tests
 * decode a real one. Runs with `pnpm test`, without a browser.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { openDecoder } from './decodeFrames'

const media = vi.hoisted(() => ({
  track: { canDecode: vi.fn(), getFirstTimestamp: vi.fn() },
  getTrack: vi.fn(),
  dispose: vi.fn(),
  sinkOptions: vi.fn(),
  pictures: vi.fn(),
}))
vi.mock('mediabunny', () => ({
  // Only their names matter here.
  MP4: 'MP4',
  QTFF: 'QTFF',
  WEBM: 'WEBM',
  MATROSKA: 'MATROSKA',
  BlobSource: class {},
  Input: class {
    getPrimaryVideoTrack = media.getTrack
    dispose = media.dispose
  },
  CanvasSink: class {
    constructor(_track: unknown, options: unknown) {
      media.sinkOptions(options)
    }
    canvasesAtTimestamps = media.pictures
  },
}))

const size = { width: 72, height: 128 }
const open = (times = [0.01, 0.04]) => openDecoder(new Blob(), times, size)

beforeEach(() => {
  vi.resetAllMocks()
  vi.stubGlobal('VideoDecoder', class {})
  vi.stubGlobal('createImageBitmap', (canvas: string) => Promise.resolve(`copy of ${canvas}`))
  media.getTrack.mockResolvedValue(media.track)
  media.track.canDecode.mockResolvedValue(true)
  media.track.getFirstTimestamp.mockResolvedValue(0)
  media.pictures.mockImplementation(async function* (times: number[]) {
    for (const time of times) yield { canvas: `picture at ${time}`, timestamp: time }
  })
})
afterEach(() => vi.unstubAllGlobals())

describe('openDecoder', () => {
  it('gives the pictures in order, in the size the model gets', async () => {
    const decoder = await open()
    expect(await decoder?.next()).toEqual({ bitmap: 'copy of picture at 0.01', start: 0.01 })
    expect(await decoder?.next()).toEqual({ bitmap: 'copy of picture at 0.04', start: 0.04 })
    expect(media.sinkOptions).toHaveBeenCalledWith(expect.objectContaining(size))
  })

  it('repeats the first picture when the video starts late', async () => {
    media.track.getFirstTimestamp.mockResolvedValue(0.02)
    await open()
    expect(media.pictures).toHaveBeenCalledWith([0.02, 0.04])
  })

  it('fails when the pictures run out early', async () => {
    const decoder = await open([])
    await expect(decoder?.next()).rejects.toThrow('stopped before the end')
  })

  it('frees everything when stopped, also when the decoder already failed', async () => {
    const pictures = { return: vi.fn(() => Promise.reject(new Error('broken'))) }
    media.pictures.mockReturnValue(pictures)
    const decoder = await open()
    decoder?.stop()
    expect(pictures.return).toHaveBeenCalledOnce()
    expect(media.dispose).toHaveBeenCalledOnce()
  })

  it('gives null in a browser without a decoder', async () => {
    vi.unstubAllGlobals()
    expect(await open()).toBeNull()
  })

  it.each([
    ['has no video in it', () => media.getTrack.mockResolvedValue(null)],
    [
      'is of a kind this browser cannot decode',
      () => media.track.canDecode.mockResolvedValue(false),
    ],
    ['cannot be opened', () => media.getTrack.mockRejectedValue(new Error('unknown format'))],
  ])('gives null when the file %s', async (_problem, prepare) => {
    prepare()
    expect(await open()).toBeNull()
    expect(media.dispose).toHaveBeenCalledOnce()
  })
})
