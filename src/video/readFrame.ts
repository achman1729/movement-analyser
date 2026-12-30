/**
 * Purpose: Reads still pictures out of a video, each at an exact time. This is the slow way, for when
 * the browser can't do it in one go (decodeFrames.ts).
 * How it works: It moves the video to a time, waits until the new picture is up, draws it on a
 * hidden canvas and copies that into a bitmap, which can be handed to the pose worker.
 */

/** Longest side of the frames handed to the model, in pixels. It works on 256 × 256 crops anyway. */
const MAX_SIDE = 1280

/** One picture from the video. */
export interface VideoFrameImage {
  bitmap: ImageBitmap
  /** When this frame starts in the video, in seconds, or null if the browser didn't say. */
  start: number | null
}

/** The size of the pictures handed to the model, in pixels. */
export interface FrameSize {
  width: number
  height: number
}

/** The size of the video's frames, shrunk to what the model can use. Small videos keep their size. */
export function frameSize({ videoWidth, videoHeight }: HTMLVideoElement): FrameSize {
  const scale = Math.min(1, MAX_SIDE / Math.max(videoWidth, videoHeight))
  return { width: Math.round(videoWidth * scale), height: Math.round(videoHeight * scale) }
}

/** Waits a while, then gives null. */
const wait = (ms: number) => new Promise<null>((resolve) => setTimeout(resolve, ms, null))

/** Returns a function that reads the frame at a given time, shrunk to a size the model can use. */
export function createFrameReader(
  video: HTMLVideoElement,
): (time: number) => Promise<VideoFrameImage> {
  // One small canvas is reused for every frame.
  const canvas = Object.assign(document.createElement('canvas'), frameSize(video))
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('This browser could not create a canvas to read the video with.')

  // How many frames in a row the browser showed without announcing them.
  let misses = 0

  return async (time) => {
    // Start listening before moving the video, or a fast browser could finish first.
    const seeked = new Promise<void>((resolve, reject) => {
      // A player that hits a damaged picture stops for good. It never gets to the next one, so
      // without this check the app would wait forever.
      const fail = () => reject(new Error('This video is damaged. Try another clip.'))
      if (video.error) fail()
      video.addEventListener('error', fail, { once: true })
      video.addEventListener(
        'seeked',
        () => {
          video.removeEventListener('error', fail)
          resolve()
        },
        { once: true },
      )
    })
    const shown = new Promise<number>((resolve) => {
      video.requestVideoFrameCallback((_now, frame) => resolve(frame.mediaTime))
    })
    video.currentTime = time
    await seeked
    // "Seeked" can fire before the new picture is up, so wait for the picture as well. Some
    // browsers don't announce it while paused: after three misses, just pause for a moment.
    const start = await Promise.race([shown, wait(misses < 3 ? 250 : 30)])
    misses = start === null ? misses + 1 : 0

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
    return { bitmap: await createImageBitmap(canvas), start }
  }
}
