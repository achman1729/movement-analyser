/**
 * Purpose: Unit tests for openVideo.ts.
 * How it works: It reads a pretend video with stand-ins for the decoder and the player, and lets the
 * decoder fail. Runs with `pnpm test`, without a browser.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { log } from '../log/log'
import { openDecoder } from './decodeFrames'
import { openVideo } from './openVideo'

const readFromPlayer = vi.hoisted(() => vi.fn())
vi.mock('./decodeFrames', () => ({ openDecoder: vi.fn() }))
vi.mock('./readFrame', () => ({
  createFrameReader: () => readFromPlayer,
  frameSize: () => ({ width: 10, height: 20 }),
}))

const decoder = { next: vi.fn(), stop: vi.fn() }
const file = new Blob()
const times = [0.1, 0.2, 0.3]
const open = () => openVideo({} as HTMLVideoElement, file, times)

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(openDecoder).mockResolvedValue(decoder)
  decoder.next.mockResolvedValue('decoded')
  readFromPlayer.mockImplementation((time: number) => Promise.resolve(`player at ${time}`))
})

describe('openVideo', () => {
  it('uses the decoder when there is one', async () => {
    const video = await open()
    expect(openDecoder).toHaveBeenCalledWith(file, times, { width: 10, height: 20 })
    expect(await video.read(0)).toBe('decoded')
    expect(video.method()).toBe('decoder')
    expect(readFromPlayer).not.toHaveBeenCalled()
    video.stop()
    expect(decoder.stop).toHaveBeenCalledOnce()
  })

  it('uses the player when there is no decoder', async () => {
    vi.mocked(openDecoder).mockResolvedValue(null)
    const video = await open()
    expect(await video.read(1)).toBe('player at 0.2')
    expect(video.method()).toBe('player')
    video.stop()
  })

  it('opens a new decoder from the frame where the browser took it away', async () => {
    decoder.next.mockResolvedValueOnce('decoded').mockRejectedValueOnce(new Error('reclaimed'))
    const video = await open()
    for (const index of [0, 1, 2]) expect(await video.read(index)).toBe('decoded')
    expect(video.method()).toBe('decoder')
    expect(openDecoder).toHaveBeenCalledTimes(2)
    expect(openDecoder).toHaveBeenLastCalledWith(file, [0.2, 0.3], { width: 10, height: 20 })
    expect(decoder.stop).toHaveBeenCalledOnce()
  })

  it('stops the new decoder when cancelled while it opens', async () => {
    decoder.next.mockResolvedValueOnce('decoded').mockRejectedValueOnce(new Error('reclaimed'))
    const video = await open()
    await video.read(0)
    const late = { next: vi.fn(), stop: vi.fn() }
    vi.mocked(openDecoder).mockImplementationOnce(() => {
      video.stop()
      return Promise.resolve(late)
    })
    await expect(video.read(1)).rejects.toThrow('reclaimed')
    expect(late.stop).toHaveBeenCalledOnce()

    // The same, when there is no new decoder to be had.
    decoder.next.mockResolvedValueOnce('decoded').mockRejectedValueOnce(new Error('reclaimed'))
    const other = await open()
    await other.read(0)
    vi.mocked(openDecoder).mockImplementationOnce(() => {
      other.stop()
      return Promise.resolve(null)
    })
    await expect(other.read(1)).rejects.toThrow('reclaimed')
    expect(readFromPlayer).not.toHaveBeenCalled()
  })

  it('lets the player take over from the frame where the decoder fails twice', async () => {
    const warn = vi.spyOn(log, 'warn').mockImplementation(() => {})
    decoder.next.mockResolvedValueOnce('decoded').mockRejectedValue(new Error('broken'))
    const video = await open()
    expect(await video.read(0)).toBe('decoded')
    expect(await video.read(1)).toBe('player at 0.2')
    expect(await video.read(2)).toBe('player at 0.3')
    expect(video.method()).toBe('player')
    // Once for each decoder, with the moment in the video.
    expect(warn).toHaveBeenCalledTimes(2)
    expect(warn).toHaveBeenCalledWith('decoder failed', expect.any(Error), { seconds: 0.2 })
    expect(decoder.next).toHaveBeenCalledTimes(3)
    expect(decoder.stop).toHaveBeenCalledTimes(2)
  })

  it('leaves the player alone once it is stopped', async () => {
    const video = await open()
    video.stop()
    decoder.next.mockRejectedValue(new Error('stopped'))
    await expect(video.read(0)).rejects.toThrow('stopped')
    expect(readFromPlayer).not.toHaveBeenCalled()
  })
})
