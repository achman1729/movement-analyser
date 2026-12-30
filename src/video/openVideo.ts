/**
 * Purpose: Picks how to read the frames of a video: in one go if the browser can, or else by moving
 * the player to each frame.
 * How it works: It tries the browser's decoder first (decodeFrames.ts). Without one, or if the
 * decoder fails halfway, the player takes over from that frame on (readFrame.ts), so no frame is lost.
 */
import { createFrameReader, frameSize, type VideoFrameImage } from './readFrame'

/** How the frames were read: by the decoder in one go, or by the player one jump at a time. */
export type ReadMethod = 'decoder' | 'player'

/** A video that's ready to be read. Call `stop` when you're done. */
export interface OpenVideo {
  /** Reads one frame. Ask for them in order, from 0. */
  read: (index: number) => Promise<VideoFrameImage>
  /** How the last frame was read. */
  method: () => ReadMethod
  stop: () => void
}

/** Opens a video to read the frames at these times, in seconds and from early to late. */
export async function openVideo(
  video: HTMLVideoElement,
  file: Blob,
  times: number[],
): Promise<OpenVideo> {
  const readFromPlayer = createFrameReader(video)
  // Loaded only now, because it's a third of the app's code and the page can show without it.
  const { openDecoder } = await import('./decodeFrames')
  let decoder = await openDecoder(file, times, frameSize(video))
  let stopped = false

  return {
    read: async (index) => {
      if (decoder) {
        try {
          return await decoder.next()
        } catch (error) {
          // Cancel stops the decoder too, and then the player has to stay where it is.
          if (stopped) throw error
          decoder.stop()
          decoder = null
        }
      }
      return readFromPlayer(times[index])
    },
    method: () => (decoder ? 'decoder' : 'player'),
    stop: () => {
      stopped = true
      decoder?.stop()
    },
  }
}
