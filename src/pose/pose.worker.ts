/**
 * Purpose: Runs the pose model apart from the page, so scrolling and Cancel keep working.
 * How it works: It waits for a message from poseClient.ts, loads a model or finds the joints in one
 * frame, and sends back exactly one reply. If something goes wrong, the reply says what.
 */
import type { PoseLandmarker } from '@mediapipe/tasks-vision'
import { loadPoseLandmarker } from './landmarker'
import type { PoseReply, PoseRequest } from './messages'

/** The parts of a worker's global scope used here. TypeScript only knows the page's version. */
interface WorkerScope {
  onmessage: ((event: MessageEvent<PoseRequest>) => void) | null
  postMessage(reply: PoseReply): void
}
const scope = self as unknown as WorkerScope

/** The loaded model. It stays in memory between frames. */
let landmarker: PoseLandmarker | undefined

/** Does what one message asks and returns the reply to it. */
async function answer(request: PoseRequest): Promise<PoseReply> {
  if (request.type === 'load') {
    const loaded = await loadPoseLandmarker(request.variant)
    landmarker = loaded.landmarker
    return { type: 'loaded', delegate: loaded.delegate }
  }

  if (!landmarker) throw new Error('The pose model has not loaded yet.')
  const { bitmap, timestampMs } = request
  const start = performance.now()
  const result = landmarker.detectForVideo(bitmap, timestampMs)
  // The model returns a list of people. It looks for one, so take the first.
  const landmarks = result.landmarks[0] ?? null
  const ms = performance.now() - start
  // Give the picture's memory back straight away.
  bitmap.close()
  return { type: 'detected', landmarks, ms }
}

// Answer every message, and turn any error into a "failed" reply so the page isn't left waiting.
scope.onmessage = (event) => {
  answer(event.data).then(
    (reply) => scope.postMessage(reply),
    (error: unknown) =>
      scope.postMessage({
        type: 'failed',
        message: error instanceof Error ? error.message : String(error),
      }),
  )
}
