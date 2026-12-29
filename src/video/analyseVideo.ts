/**
 * Purpose: Analyses a whole video. This is what the Analyse button starts.
 * How it works: It starts a pose worker, reads each frame, finds the joints and collects them in a
 * Recording. The worker always stops at the end, even after an error or Cancel.
 */
import { frameCount, frameTime, type Recording } from '../engine/recording'
import type { Skeleton } from '../engine/types'
import { fromMediaPipe } from '../pose/mapping'
import type { ModelVariant } from '../pose/messages'
import { PoseClient } from '../pose/poseClient'
import { processFrames } from './processFrames'
import { createFrameReader } from './readFrame'

/** What the page chooses before it starts. */
export interface AnalyseOptions {
  variant: ModelVariant
  /** How many frames to read from each second of video. */
  fps: number
  /** Called after every frame, to move the progress bar and draw the latest skeleton. */
  onFrame: (done: number, total: number, skeleton: Skeleton | null) => void
}

/** Finds the joints in every frame of a loaded video. Aborting the signal stops it straight away. */
export async function analyseVideo(
  video: HTMLVideoElement,
  { variant, fps, onFrame }: AnalyseOptions,
  signal: AbortSignal,
): Promise<Recording> {
  const { videoWidth: width, videoHeight: height, duration } = video
  if (!width || !height || !Number.isFinite(duration)) {
    throw new Error('This video has no size or length the browser can read. Try another clip.')
  }

  const total = frameCount(duration, fps)
  const frames: (Skeleton | null)[] = []
  const pose = new PoseClient()
  // A promise that only ever fails, as soon as Cancel is pressed.
  const cancelled = new Promise<never>((_resolve, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), { once: true })
  })

  /** Loads the model, then takes every frame through it. */
  async function run(): Promise<void> {
    video.pause()
    await pose.load(variant)
    const readFrame = createFrameReader(video)
    await processFrames(
      total,
      (index) => readFrame(frameTime(index, fps)),
      // Find the joints in one frame, then show them on the page.
      async (bitmap, index) => {
        const { landmarks } = await pose.detect(bitmap, (index * 1000) / fps)
        const skeleton = landmarks && fromMediaPipe(landmarks, width, height)
        frames.push(skeleton)
        onFrame(frames.length, total, skeleton)
      },
      signal,
    )
  }

  try {
    // Whichever comes first: the finished analysis, or Cancel.
    await Promise.race([run(), cancelled])
    return { fps, frames }
  } finally {
    // Free the model's memory and go back to the start of the video, whatever happened.
    pose.stop()
    video.currentTime = 0
  }
}
