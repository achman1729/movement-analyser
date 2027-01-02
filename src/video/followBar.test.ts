/**
 * Purpose: Unit tests for followBar.ts.
 * How it works: The pretend video shows a striped plate at a known spot in each frame, and the
 * pretend canvas works out which pixels a copied part has. Runs with `pnpm test`, without a browser.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { followBar } from './followBar'
import { keepScreenOn } from './keepScreenOn'
import { openVideo } from './openVideo'

vi.mock('./openVideo', () => ({ openVideo: vi.fn() }))
vi.mock('./keepScreenOn', () => ({ keepScreenOn: vi.fn() }))

/** One picture: where the plate is, in pixels of the video. Null when something hides it. */
type Picture = { x: number; y: number; turned?: number } | null

const PLATE = 72
const letSleep = vi.fn()
const stop = vi.fn()
const close = vi.fn()
/** What the small canvas shows now. */
let light: (column: number, row: number) => number

/** How light a spot of the video is. */
function lightAt(picture: Picture, x: number, y: number): number {
  if (!picture) return 90
  const [dx, dy] = [x - picture.x, y - picture.y]
  const distance = Math.hypot(dx, dy)
  if (distance > PLATE / 2) return 150
  const angle = Math.atan2(dy, dx) + (picture.turned ?? 0)
  return 80 + 40 * Math.cos(distance / 4) + 20 * Math.cos(angle)
}

const ctx = {
  clearRect: () => {},
  drawImage: (bitmap: { picture: Picture }, ...[left, top, width, , , , size]: number[]) => {
    // The bitmap is half the size of the video.
    light = (column, row) =>
      lightAt(
        bitmap.picture,
        2 * (left + ((column + 0.5) * width) / size),
        2 * (top + ((row + 0.5) * width) / size),
      )
  },
  getImageData: (_x: number, _y: number, width: number, height: number) => {
    const data = new Float32Array(4 * width * height)
    for (let i = 0; i < width * height; i++) {
      data.fill(light(i % width, Math.floor(i / width)), 4 * i, 4 * i + 3)
    }
    return { data, width, height }
  },
}

const video = { videoWidth: 1000, pause: vi.fn() } as unknown as HTMLVideoElement

/** Follows the plate through these pictures. They start at frame 2 of the recording. */
function follow(pictures: Picture[], signal = new AbortController().signal) {
  vi.mocked(openVideo).mockResolvedValue({
    read: (index) =>
      Promise.resolve({
        bitmap: { width: 500, picture: pictures[index], close } as never,
        start: 0,
      }),
    method: () => 'decoder',
    stop,
  })
  const onFrame = vi.fn()
  const options = {
    total: pictures.length + 3,
    fps: 10,
    from: 2,
    to: pictures.length + 1,
    middle: { x: 400, y: 300 },
    plate: PLATE,
    onFrame,
  }
  return { bar: followBar(video, new Blob(), options, signal), onFrame }
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(keepScreenOn).mockReturnValue(letSleep)
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) })
})
afterEach(() => vi.unstubAllGlobals())

it('follows a plate that moves and turns', async () => {
  const pictures = Array.from({ length: 30 }, (_, i) => ({
    x: 400 + 9 * Math.sin(i / 5),
    y: 300 + 8 * i,
    turned: i / 15,
  }))
  const { bar, onFrame } = follow(pictures)
  const { plate, points } = await bar
  expect(plate).toBe(PLATE)
  expect(points).toHaveLength(33)
  expect([points[0], points[1], points[32]]).toEqual([null, null, null])
  pictures.forEach(({ x, y }, i) => {
    // A centimetre is 1.6 pixels here.
    expect(Math.hypot(points[i + 2]!.x - x, points[i + 2]!.y - y)).toBeLessThan(1.6)
  })
  expect(onFrame).toHaveBeenLastCalledWith(30, 30)
  expect(vi.mocked(openVideo).mock.lastCall![2][0]).toBeCloseTo(0.2333)
  expect(close).toHaveBeenCalledTimes(30)
  expect([stop, letSleep].map((mock) => mock.mock.calls.length)).toEqual([1, 1])
})

it('gives no spot while the plate is hidden, and finds it again', async () => {
  const at = { x: 405, y: 305 }
  const { points } = await follow([{ x: 400, y: 300 }, null, at]).bar
  expect(points[3]).toBeNull()
  expect(Math.hypot(points[4]!.x - 405, points[4]!.y - 305)).toBeLessThan(1.6)
})

it('leaves the last look alone when something covers part of the plate', async () => {
  // Turned this far, it's still the plate, but it no longer looks the same.
  const { points } = await follow([
    { x: 400, y: 300 },
    { x: 400, y: 300, turned: 1.8 },
  ]).bar
  expect(points[3]).not.toBeNull()
})

it('says so when there is nothing to follow', async () => {
  await expect(follow([null]).bar).rejects.toThrow('nothing to follow')
  expect(stop).toHaveBeenCalledOnce()
})

it('lets the screen sleep again when the video does not open', async () => {
  const { bar } = follow([])
  await bar
  vi.mocked(openVideo).mockRejectedValue(new Error('broken'))
  const options = { total: 1, fps: 1, from: 0, to: 0, middle: { x: 0, y: 0 }, plate: 9 }
  await expect(
    followBar(video, new Blob(), { ...options, onFrame: vi.fn() }, new AbortController().signal),
  ).rejects.toThrow('broken')
  expect(letSleep).toHaveBeenCalledTimes(2)
})
