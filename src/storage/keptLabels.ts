/**
 * Purpose: Keeps your labels on this device, so the work isn't lost when you close the app.
 * How it works: It uses localStorage, which stays until you clear the browser's data. A clip is
 * recognised by its name and size. A browser that blocks storage gives an error instead. Then the
 * labels are gone after a refresh, unless you saved them as a file.
 */
import { labelsFromJson, labelsToJson, type ClipLabels } from '../engine/labels'

const NONE: ClipLabels = { reps: [], knees: [] }

/** The name under which the labels of a clip are kept. */
const keyOf = (clip: File) => `labels ${clip.size} ${clip.name}`

/** Keeps the labels of a clip, instead of the ones before. */
export function keepLabels(clip: File, labels: ClipLabels): void {
  try {
    const { reps, knees } = labels
    if (reps.length + knees.length > 0)
      localStorage.setItem(keyOf(clip), labelsToJson(clip.name, labels))
    else localStorage.removeItem(keyOf(clip))
  } catch {
    // Nothing to do: they can still be saved as a file.
  }
}

/** The labels this clip got before, or none. */
export function keptLabels(clip: File): ClipLabels {
  try {
    const text = localStorage.getItem(keyOf(clip))
    return text === null ? NONE : labelsFromJson(text)
  } catch {
    return NONE
  }
}
