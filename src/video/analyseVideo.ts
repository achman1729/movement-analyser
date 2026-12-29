/**
 * Purpose: Analyses a whole video. This is what the Analyse button starts.
 * How it works: It loads the pose model, reads each frame, finds the joints and collects them in a
 * Recording. The model's memory is always given back at the end, even after an error or Cancel.
 */
import { frameCount, frameTime, type Recording } from '../engine/recording'
import type { Skeleton } from '../engine/types'
import { loadPoseLandmarker, type ModelVariant } from '../pose/landmarker'
import { fromMediaPipe } from '../pose/mapping'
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

/** Finds the joints in every frame of a loaded video. Aborting the signal stops it. */
export async function analyseVideo(
  video: HTMLVideoElement,
  { variant, fps, onFrame }: AnalyseOptions,
  signal: AbortSignal,
): Promise<Recording> {
  const { videoWidth: width, videoHeight: height, duration } = video
  if (!width || !height || !Number.isFinite(duration)) {
    throw new Error('This video has no size or length the browser can read. Try another clip.')
  }

  video.pause()
  const total = frameCount(duration, fps)
  const frames: (Skeleton | null)[] = []
  // Load the model afresh for each analysis, because its timestamps may never go back.
  const { landmarker } = await loadPoseLandmarker(variant)
  try {
    const readFrame = createFrameReader(video)
    await processFrames(
      total,
      (index) => readFrame(frameTime(index, fps)),
      // Find the joints in one frame, then show them on the page.
      (bitmap, index) => {
        // The model returns a list of people. It looks for one, so take the first.
        const landmarks = landmarker.detectForVideo(bitmap, (index * 1000) / fps).landmarks[0]
        bitmap.close()
        const skeleton = landmarks ? fromMediaPipe(landmarks, width, height) : null
        frames.push(skeleton)
        onFrame(frames.length, total, skeleton)
        // The model has already answered by now, so there is nothing left to wait for.
        return Promise.resolve()
      },
      signal,
    )
    return { fps, frames }
  } finally {
    // Free the model's memory and go back to the start of the video, whatever happened.
    landmarker.close()
    video.currentTime = 0
  }
}
