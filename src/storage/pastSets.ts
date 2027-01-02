/**
 * Purpose: Keeps every set you analysed on this device, so you can look at it again later.
 * How it works: Only the joints are kept, not the video, because a video takes far more space. The
 * key of each set is when it was analysed and the name of its clip. So the list can be made from the
 * keys alone, without opening any set, and the storage already has them in order of time.
 */
import type { Recording } from '../engine/recording'
import { finished, withStore } from './database'

/** When a set was analysed, in milliseconds since 1970, and the file name of its clip. */
export type PastSet = [analysedAt: number, clip: string]

/** Keeps the joints of a set. Gives its key, or null when the browser can't store them. */
export async function keepSet(recording: Recording): Promise<PastSet | null> {
  const key: PastSet = [Date.now(), recording.clip]
  return replaceSet(key, recording)
}

/** Keeps a changed set in the place of the old one. Does nothing for one that was never stored. */
export async function replaceSet(
  key: PastSet | null,
  recording: Recording,
): Promise<PastSet | null> {
  if (!key) return null
  const stored = await withStore('past-sets', (store) => finished(store.put(recording, key)))
  return stored === null ? null : key
}

/** All the sets on this device, the newest first. */
export async function listSets(): Promise<PastSet[]> {
  const keys = await withStore('past-sets', (store) => finished(store.getAllKeys()))
  return ((keys ?? []) as PastSet[]).reverse()
}

/** The joints of one set, or null if it's gone. */
export async function openSet(set: PastSet): Promise<Recording | null> {
  const found = await withStore('past-sets', (store) =>
    finished<Recording | undefined>(store.get(set)),
  )
  return found ?? null
}

/** Deletes one set for good. */
export async function deleteSet(set: PastSet): Promise<void> {
  await withStore('past-sets', (store) => finished(store.delete(set)))
}
