/**
 * Purpose: Reads the pictures of a video in one go, straight from the file. That's the fast way.
 * How it works: Mediabunny opens the file, and the browser's own decoder (WebCodecs) unpacks each
 * picture once, in order. The slow way, in readFrame.ts, moves the player to every picture, and the
 * player then unpacks the ones before it again each time. Browsers only offer the decoder on
 * https:// and localhost pages, and not for every kind of video.
 */
import { BlobSource, CanvasSink, Input, MATROSKA, MP4, QTFF, WEBM } from 'mediabunny'
import { log } from '../log/log'
import type { FrameSize, VideoFrameImage } from './readFrame'

/** The opened video. Always call `stop` when you're done, to free the browser's decoder. */
export interface FrameDecoder {
  /** Gives the picture for the next of the times. */
  next: () => Promise<VideoFrameImage>
  stop: () => void
}

/**
 * Opens a video to read the frames at these times, in seconds and from early to late. Gives null if
 * this browser can't decode this video itself.
 */
export async function openDecoder(
  file: Blob,
  times: number[],
  size: FrameSize,
): Promise<FrameDecoder | null> {
  if (!('VideoDecoder' in globalThis)) return null
  // What phones and browsers record: MP4, MOV, WebM and MKV.
  const input = new Input({ source: new BlobSource(file), formats: [MP4, QTFF, WEBM, MATROSKA] })
  try {
    const track = await input.getPrimaryVideoTrack()
    if (!track || !(await track.canDecode())) {
      input.dispose()
      return null
    }
    // Some videos start a moment late. The player shows their first picture until then, so do too.
    const first = await track.getFirstTimestamp()
    // One canvas is reused for every frame. It also turns the picture upright, as the player does.
    const sink = new CanvasSink(track, { ...size, fit: 'fill', poolSize: 1 })
    const pictures = sink.canvasesAtTimestamps(times.map((time) => Math.max(time, first)))
    return {
      next: async () => {
        const { value } = await pictures.next()
        if (!value) throw new Error('The decoder stopped before the end of the video.')
        return { bitmap: await createImageBitmap(value.canvas), start: value.timestamp }
      },
      stop: () => {
        // Nobody waits for this, so a decoder that already failed has nothing left to report.
        pictures.return().catch(() => {})
        input.dispose()
      },
    }
  } catch (error) {
    // A file Mediabunny can't open. The player may still be able to.
    log.warn('decoder could not open the video', error)
    input.dispose()
    return null
  }
}
