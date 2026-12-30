/**
 * Purpose: Lets the page use the pose worker as if it were an ordinary object.
 * How it works: Each method sends one message and returns a promise, which settles when the reply
 * arrives. Replies carry no number, so only one request can be open at a time.
 */
import { currentSession } from '../log/log'
import type { Delegate, ModelVariant, PoseReply, PoseRequest } from './messages'

/** The page's side of the conversation with the pose worker. */
export class PoseClient {
  // Vite finds the worker through this exact pattern and gives it a file of its own.
  private readonly worker = new Worker(new URL('./pose.worker.ts', import.meta.url), {
    type: 'module',
  })

  /**
   * Loads a model, and says whether to trace the back too, which takes extra time. Resolves with
   * where it runs: the GPU or the CPU.
   */
  async load(variant: ModelVariant, traceBack: boolean): Promise<Delegate> {
    const reply = await this.ask({ type: 'load', variant, traceBack, session: currentSession() })
    if (reply.type !== 'loaded') throw new Error(`Unexpected reply: ${reply.type}`)
    return reply.delegate
  }

  /** Finds the joints in one frame. Timestamps must rise from frame to frame. */
  async detect(
    bitmap: ImageBitmap,
    timestampMs: number,
  ): Promise<Omit<Extract<PoseReply, { type: 'detected' }>, 'type'>> {
    // Listing the bitmap hands it over to the worker instead of copying it.
    const reply = await this.ask({ type: 'detect', bitmap, timestampMs }, [bitmap])
    if (reply.type !== 'detected') throw new Error(`Unexpected reply: ${reply.type}`)
    return reply
  }

  /** Stops the worker at once and frees the model's memory. */
  stop(): void {
    this.worker.terminate()
  }

  /** Sends one message and waits for the reply. The transfer list is handed over, not copied. */
  private ask(request: PoseRequest, transfer: Transferable[] = []): Promise<PoseReply> {
    return new Promise((resolve, reject) => {
      this.worker.onmessage = ({ data }: MessageEvent<PoseReply>) => {
        if (data.type !== 'failed') {
          resolve(data)
          return
        }
        const error = new Error(data.message)
        // The place in the worker's code, which is more useful in the logs than this line.
        error.stack = data.stack
        reject(error)
      }
      // This catches errors the worker can't report itself, such as a file that won't load.
      this.worker.onerror = (event) =>
        reject(new Error(event.message || 'The pose worker could not start.'))
      this.worker.postMessage(request, transfer)
    })
  }
}
