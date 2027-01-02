/**
 * Purpose: Follows the plate of the barbell through the video, from the spot where you pressed it.
 * How it works: It reads the video again. In every frame it copies the part around the last spot to
 * a small canvas, and looks there for the plate (engine/findPatch.ts). It compares with the plate as
 * it was at the start, so it can't slowly slide off, and as it was a moment ago, because a plate
 * turns. A frame where something hides the plate gets no spot, and then it keeps looking there.
 */
import { cutPatch, findPatch, toGrey, type Patch } from '../engine/findPatch'
import { frameTime, type Bar } from '../engine/recording'
import type { Point } from '../engine/types'
import { keepScreenOn } from './keepScreenOn'
import { openVideo, type OpenVideo } from './openVideo'
import { processFrames } from './processFrames'

/** How many pixels the plate gets on the small canvas. More is more exact, but slower. */
const PLATE = 36
/** And how many pixels around it to look. A bar never moves that far between two frames. */
const AROUND = 14
const SIZE = PLATE + 2 * AROUND

/** From this score on, it's the plate. */
const FOUND = 0.6
/** From this score on, nothing is in front of it, so this is what it looks like now. */
const CLEAR = 0.8

/** What to follow, and where. */
export interface BarOptions {
  /** How many frames the recording has, and how many per second. */
  total: number
  fps: number
  /** The first and the last frame to look at. You pressed the plate in the first one. */
  from: number
  to: number
  /** The middle of the plate and how wide it is, in pixels of the video. */
  middle: Point
  plate: number
  onFrame: (done: number, total: number) => void
}

/** Finds the plate in those frames of a loaded video. Aborting the signal stops it straight away. */
export async function followBar(
  video: HTMLVideoElement,
  file: Blob,
  { total, fps, from, to, middle, plate, onFrame }: BarOptions,
  signal: AbortSignal,
): Promise<Bar> {
  const canvas = Object.assign(document.createElement('canvas'), { width: SIZE, height: SIZE })
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  // A plate that gets smaller on this canvas must not lose its thin lines at random.
  ctx.imageSmoothingQuality = 'high'
  /** How many pixels of the video go into one on the small canvas. */
  const scale = plate / PLATE

  /** The part of a frame around a spot, in grey. */
  function lookAt(bitmap: ImageBitmap, { x, y }: Point) {
    // Large videos are read at a smaller size.
    const shrunk = bitmap.width / video.videoWidth
    const half = (SIZE / 2) * scale
    ctx.clearRect(0, 0, SIZE, SIZE)
    ctx.drawImage(
      bitmap,
      (x - half) * shrunk,
      (y - half) * shrunk,
      2 * half * shrunk,
      2 * half * shrunk,
      0,
      0,
      SIZE,
      SIZE,
    )
    return toGrey(ctx.getImageData(0, 0, SIZE, SIZE))
  }

  const points: Bar['points'] = Array.from({ length: total }, () => null)
  const count = to - from + 1
  let last = middle
  let first: Patch | null = null
  let recent: Patch | null = null

  /** Looks for the plate in one frame. */
  function find(bitmap: ImageBitmap, index: number) {
    if (!first) {
      first = cutPatch(lookAt(bitmap, middle), PLATE)
      if (!first) throw new Error('There is nothing to follow there. Press the plate itself.')
      recent = first
      points[from] = middle
      return
    }
    const { x, y, score } = findPatch(lookAt(bitmap, last), [first, recent!])
    if (score < FOUND) return
    last = {
      x: last.x + (x - SIZE / 2) * scale,
      y: last.y + (y - SIZE / 2) * scale,
    }
    points[from + index] = last
    if (score >= CLEAR) recent = cutPatch(lookAt(bitmap, last), PLATE)
  }

  video.pause()
  const letScreenSleep = keepScreenOn()
  const times = Array.from({ length: count }, (_, index) => frameTime(from + index, fps))
  let source: OpenVideo | null = null
  try {
    source = await openVideo(video, file, times)
    const { read } = source
    await processFrames(
      count,
      async (index) => (await read(index)).bitmap,
      (bitmap, index) => {
        find(bitmap, index)
        bitmap.close()
        onFrame(index + 1, count)
        return Promise.resolve()
      },
      signal,
    )
    return { plate, points }
  } finally {
    source?.stop()
    letScreenSleep()
  }
}
