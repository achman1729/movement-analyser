/**
 * Purpose: Runs the pose model apart from the page, so scrolling and Cancel keep working.
 * How it works: It waits for a message from poseClient.ts, loads a model or finds the joints in one
 * frame, and sends back exactly one reply. If something goes wrong, the reply says what.
 */
import type { MPMask } from '@mediapipe/tasks-vision'
import { traceBack } from '../engine/back'
import { errorMessage } from '../errorMessage'
import { catchErrors } from '../log/catchErrors'
import { joinSession } from '../log/log'
import { loadPoseLandmarker, type LoadedModel } from './landmarker'
import { fromMediaPipe, type NormalizedPoint } from './mapping'
import type { PoseReply, PoseRequest } from './messages'

/** The parts of a worker's global scope used here. TypeScript only knows the page's version. */
interface WorkerScope extends EventTarget {
  onmessage: ((event: MessageEvent<PoseRequest>) => void) | null
  postMessage(reply: PoseReply): void
}
const scope = self as unknown as WorkerScope
// The page doesn't hear about everything that goes wrong in here.
catchErrors(scope)

/** The loaded model. It stays in memory between frames. */
let model: LoadedModel | undefined

/** Traces the back in the body mask, which gives the chance that each pixel is the person. */
function findBack(landmarks: NormalizedPoint[], mask: MPMask): (NormalizedPoint | null)[] | null {
  const { width, height } = mask
  // One number per pixel, row by row, from 0 (background) to 1 (person).
  const chances = mask.getAsFloat32Array()
  const back = traceBack(fromMediaPipe(landmarks, width, height), (x, y) => {
    const inside = x >= 0 && x < width && y >= 0 && y < height
    return inside && chances[Math.floor(y) * width + Math.floor(x)] > 0.5
  })
  // Send the line on the same 0–1 scale as the landmarks, so the page can treat both alike.
  return back && back.map((point) => point && { x: point.x / width, y: point.y / height })
}

/** Does what one message asks and returns the reply to it. */
async function answer(request: PoseRequest): Promise<PoseReply> {
  if (request.type === 'load') {
    joinSession(request.session)
    model = await loadPoseLandmarker(request.variant, request.traceBack)
    return { type: 'loaded', delegate: model.delegate }
  }

  if (!model) throw new Error('The pose model has not loaded yet.')
  const { bitmap, timestampMs } = request
  const start = performance.now()
  const result = model.landmarker.detectForVideo(bitmap, timestampMs)
  if (model.isLost()) throw new Error('The browser took the graphics card away. Try it again.')
  // The model returns a list of people. It looks for one, so take the first.
  const landmarks = result.landmarks[0] ?? null
  const mask = result.segmentationMasks?.[0]
  const back = landmarks && mask ? findBack(landmarks, mask) : null
  const ms = performance.now() - start
  // Give the memory of the mask and the picture back straight away.
  result.close()
  bitmap.close()
  return { type: 'detected', landmarks, back, ms }
}

// Answer every message, and turn any error into a "failed" reply so the page isn't left waiting.
scope.onmessage = (event) => {
  answer(event.data).then(
    (reply) => scope.postMessage(reply),
    (error: unknown) =>
      scope.postMessage({
        type: 'failed',
        message: errorMessage(error),
        stack: error instanceof Error ? error.stack : undefined,
      }),
  )
}
