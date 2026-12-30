/**
 * Purpose: The recording: every frame's joints for one video, and when each frame is showing.
 * How it works: Analysing a clip fills one Recording. The timing functions match frame numbers to
 * moments in the video, so reading a frame and finding it again always agree.
 */
import type { Skeleton } from './types'

/** Everything the app keeps about one analysed video. */
export interface Recording {
  /** Frames read per second of video. */
  fps: number
  /** One entry per frame, in order. Null where the model found nobody. */
  frames: (Skeleton | null)[]
}

/** How many frames to read from a video of this length, in seconds. */
export function frameCount(duration: number, fps: number): number {
  return Math.max(1, Math.round(duration * fps))
}

/**
 * When to read a frame, in seconds: a third of the way into its slot. At the very start, rounding
 * could land on the frame before; in the middle, two frames meet if the clip has twice the rate.
 */
export function frameTime(index: number, fps: number): number {
  return (index + 1 / 3) / fps
}

/** Which frame is showing at a moment in the video. */
export function frameIndexAt(time: number, fps: number, count: number): number {
  // Browsers round frame times down a little, so lean towards the later frame.
  const index = Math.floor(time * fps + 0.01)
  return Math.min(count - 1, Math.max(0, index))
}
