/**
 * Purpose: Picks how to read the frames of a video: in one go if the browser can, or else by moving
 * the player to each frame.
 * How it works: It tries the browser's decoder first (decodeFrames.ts). A browser can take the
 * decoder away halfway, for example while you look at another tab, so then it opens a new one from
 * that frame on. Without a decoder, or if the new one fails at once, the player takes over
 * (readFrame.ts). Either way, no frame is lost.
 */
import { log } from '../log/log'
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
  /** Whether this decoder has given a picture yet. If not, another one won't either. */
  let works = false
  let stopped = false

  return {
    read: async (index) => {
      while (decoder) {
        try {
          const image = await decoder.next()
          works = true
          return image
        } catch (error) {
          // Cancel stops the decoder too, and then the player has to stay where it is.
          if (stopped) throw error
          log.warn('decoder failed', error, { seconds: times[index] })
          decoder.stop()
          const rest = works ? times.slice(index) : null
          works = false
          decoder = rest && (await openDecoder(file, rest, frameSize(video)))
          // Cancel may have come while the new one was opening.
          if (stopped) {
            decoder?.stop()
            throw error
          }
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
