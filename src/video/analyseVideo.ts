/**
 * Purpose: Analyses a whole video. This is what the Analyse button starts.
 * How it works: It starts a pose worker, reads each frame, finds the joints and collects them in a
 * Recording, timing each part on the way. The screen stays on meanwhile. If the phone interrupts it
 * anyway, it carries on from the first missing frame with a fresh worker (carryOn.ts).
 */
import { frameCount, frameTime, type CameraView, type Recording } from '../engine/recording'
import type { Skeleton } from '../engine/types'
import { log } from '../log/log'
import { spread } from '../log/spread'
import { fromMediaPipe } from '../pose/mapping'
import type { Delegate, ModelVariant } from '../pose/messages'
import { PoseClient } from '../pose/poseClient'
import { carryOn } from './carryOn'
import { keepScreenOn } from './keepScreenOn'
import { processFrames } from './processFrames'
import { openVideo, type ReadMethod } from './openVideo'

/**
 * The longest video it takes, in minutes. A set lasts a minute or two. But a file can claim to last
 * for days, and the list of all those frames would freeze the page.
 */
const MAX_MINUTES = 10

/** What the page chooses before it starts. */
export interface AnalyseOptions {
  variant: ModelVariant
  /** How many frames to read from each second of video. */
  fps: number
  /** Which side of the lifter the camera filmed. */
  view: CameraView
  /** Called after every frame, to move the progress bar and draw the latest skeleton. */
  onFrame: (done: number, total: number, skeleton: Skeleton | null) => void
}

/** How long everything took, for the Timing panel. */
interface Timing {
  /** Where the model ran. */
  delegate: Delegate
  /** Average time to find the joints in one frame, in milliseconds. */
  modelMs: number
  /** Average time to read one frame from the video, in milliseconds. */
  readMs: number
  /** Whether the frames were read in one go, or by moving the player to each of them. */
  readMethod: ReadMethod
  /** From start to finish, including loading the model, in seconds. */
  totalSeconds: number
  /** Frames that were the same as the one before, as far as the browser can tell. */
  repeats: number
  /** How often it had to start again halfway, such as after the phone paused the page. */
  interruptions: number
}

/** The result: the joints, and how long it took to find them. */
export interface Analysis {
  recording: Recording
  timing: Timing
}

/** Finds the joints in every frame of a loaded video. Aborting the signal stops it straight away. */
export async function analyseVideo(
  video: HTMLVideoElement,
  file: File,
  { variant, fps, view, onFrame }: AnalyseOptions,
  signal: AbortSignal,
): Promise<Analysis> {
  const { videoWidth: width, videoHeight: height, duration } = video
  if (!width || !height || !Number.isFinite(duration)) {
    throw new Error('This video has no size or length the browser can read. Try another clip.')
  }
  if (duration > MAX_MINUTES * 60) {
    throw new Error(`This video is longer than ${MAX_MINUTES} minutes. Cut it down to one set.`)
  }

  // What gets collected along the way.
  const started = performance.now()
  const total = frameCount(duration, fps)
  const times = Array.from({ length: total }, (_, index) => frameTime(index, fps))
  const frames: (Skeleton | null)[] = []
  const modelTimes: number[] = []
  const readTimes: number[] = []
  let loadMs = 0
  let repeats = 0
  let attempts = 0

  /** Takes the frames that are still missing through the model. The first time, that's all of them. */
  async function analyseRest(signal: AbortSignal, alive: () => void) {
    attempts++
    const first = frames.length
    const source = await openVideo(video, file, times.slice(first))
    if (signal.aborted) {
      source.stop()
      throw signal.reason
    }
    const pose = new PoseClient()
    // However this ends, free the memory of the decoder and the model.
    const release = () => {
      source.stop()
      pose.stop()
    }
    signal.addEventListener('abort', release, { once: true })

    // Only a side view shows the edge of the back.
    const loadStarted = performance.now()
    const delegate = await pose.load(variant, view === 'side')
    loadMs += performance.now() - loadStarted
    // Loading can take long on a slow connection. From here on, frames should keep coming.
    alive()
    /** When the previous frame started, to notice when the same one is read twice. */
    let lastStart: number | null = null
    await processFrames(
      total - first,
      // Read one frame, and note how long that took.
      async (index) => {
        const readStarted = performance.now()
        const { bitmap, start } = await source.read(index)
        readTimes.push(performance.now() - readStarted)
        if (start !== null && start === lastStart) repeats++
        lastStart = start
        return bitmap
      },
      // Find the joints in one frame, then show them on the page.
      async (bitmap, index) => {
        const { landmarks, back, ms } = await pose.detect(bitmap, ((first + index) * 1000) / fps)
        // A late answer must not end up among the frames of the next attempt.
        signal.throwIfAborted()
        // The first frame also warms the model up, so leave it out of the average.
        if (index > 0) modelTimes.push(ms)
        const skeleton = landmarks && fromMediaPipe(landmarks, width, height)
        if (skeleton && back) {
          skeleton.back = back.map((point) => point && { x: point.x * width, y: point.y * height })
        }
        frames.push(skeleton)
        alive()
        onFrame(frames.length, total, skeleton)
      },
      signal,
    )
    return { delegate, readMethod: source.method() }
  }

  video.pause()
  const letScreenSleep = keepScreenOn()
  try {
    const { delegate, readMethod } = await carryOn(analyseRest, () => frames.length, signal)
    const totalMs = performance.now() - started
    const model = spread(modelTimes)
    const read = spread(readTimes)
    // One entry for the whole video: an entry per frame would slow the analysis down.
    log.info('analysis finished', {
      model: variant,
      delegate,
      readMethod,
      view,
      fps,
      width,
      height,
      frames: total,
      framesWithPerson: frames.filter((skeleton) => skeleton !== null).length,
      repeats,
      interruptions: attempts - 1,
      loadMs: Math.round(loadMs),
      totalMs: Math.round(totalMs),
      modelAverageMs: model.average,
      modelP95Ms: model.p95,
      modelLongestMs: model.longest,
      readAverageMs: read.average,
      readP95Ms: read.p95,
      readLongestMs: read.longest,
    })
    return {
      recording: {
        clip: file.name,
        view,
        model: `mediapipe-${variant}`,
        fps,
        width,
        height,
        frames,
      },
      timing: {
        delegate,
        modelMs: model.average,
        readMs: read.average,
        readMethod,
        totalSeconds: totalMs / 1000,
        repeats,
        interruptions: attempts - 1,
      },
    }
  } finally {
    letScreenSleep()
    video.currentTime = 0
  }
}
