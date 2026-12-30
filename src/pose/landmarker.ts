/**
 * Purpose: Loads MediaPipe's Pose Landmarker, the model that finds the joints.
 * How it works: It checks that the browser and the model file are ready, then starts the model on
 * the graphics card. If that fails, it tries again on the processor, which is slower. This runs
 * inside the pose worker.
 */
import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision'
import { log } from '../log/log'
import type { Delegate, ModelVariant } from './messages'

/** The app's full address. Vite's dev server refuses to load the runtime from a path like "/wasm". */
const base = new URL(import.meta.env.BASE_URL, self.location.origin).href

/** Fails early with a clear message if `pnpm models` hasn't been run yet. */
async function assertModelExists(url: string): Promise<void> {
  const response = await fetch(url, { method: 'HEAD' })
  // For a missing file, Vite answers with the app's own web page, so check what came back too.
  const type = response.headers.get('content-type') ?? ''
  if (!response.ok || type.includes('text/html')) {
    throw new Error(
      `Model file not found at ${url}. Run "pnpm models" to download it, then reload the page.`,
    )
  }
}

/** MediaPipe reads frames through WebGL, even when the model itself runs on the CPU. */
function assertWebGl(): void {
  if (!new OffscreenCanvas(1, 1).getContext('webgl2')) {
    throw new Error(
      'MediaPipe needs WebGL, which is off in this browser. Turn on hardware acceleration in its settings, or update it.',
    )
  }
}

/** The model, where it runs, and a check that it can still be used. */
export interface LoadedModel {
  landmarker: PoseLandmarker
  delegate: Delegate
  isLost: () => boolean
}

/**
 * Creates a Pose Landmarker for whole videos (VIDEO mode), on the GPU when the
 * browser allows it and on the CPU otherwise. With `bodyMask`, it also marks which pixels are the
 * person, to trace the back with. `isLost` says whether the browser has taken the graphics card
 * away since. The model doesn't notice that itself: it just finds nobody any more.
 */
export async function loadPoseLandmarker(
  variant: ModelVariant,
  bodyMask: boolean,
): Promise<LoadedModel> {
  assertWebGl()
  const modelAssetPath = `${base}models/pose_landmarker_${variant}.task`
  await assertModelExists(modelAssetPath)
  // "true" picks the module build of the runtime, the only one a module worker can load.
  const wasm = await FilesetResolver.forVisionTasks(`${base}wasm`, true)

  /** Starts the model on the GPU or the CPU. */
  async function create(delegate: Delegate): Promise<LoadedModel> {
    const canvas = new OffscreenCanvas(1, 1)
    const landmarker = await PoseLandmarker.createFromOptions(
      // The runtime has to run afresh for each attempt, and a module only runs once per address.
      { ...wasm, wasmLoaderPath: `${wasm.wasmLoaderPath}?${delegate}` },
      {
        canvas,
        baseOptions: { modelAssetPath, delegate },
        // Follow one person from frame to frame, instead of searching each picture from scratch.
        runningMode: 'VIDEO',
        numPoses: 1,
        outputSegmentationMasks: bodyMask,
      },
    )
    // A canvas has one context, so this is the one the model uses.
    const webGl = canvas.getContext('webgl2')!
    return { landmarker, delegate, isLost: () => webGl.isContextLost() }
  }
  try {
    return await create('GPU')
  } catch (gpuError) {
    log.warn('graphics card not used', gpuError, { model: variant })
    return create('CPU')
  }
}
