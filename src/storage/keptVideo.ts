/**
 * Purpose: Keeps the chosen video while its tab is open, so a refresh doesn't lose it.
 * How it works: The video goes into IndexedDB, the browser's own storage on your device, under a
 * number that only this tab knows. That number sits in sessionStorage, which survives a refresh but
 * not closing the tab. A page can't tell that a tab was closed, so videos of other tabs are deleted
 * after a day, the next time the app opens.
 */

const DATABASE = 'movement-analyser'
const STORE = 'chosen-videos'
const DAY = 24 * 60 * 60 * 1000

/** What is saved for each tab. */
interface KeptVideo {
  file: File
  /** When it was chosen, in milliseconds since 1970. */
  savedAt: number
}

/** This tab's number. It is made up the first time, and stays the same until the tab closes. */
function tabId(): string {
  const id = sessionStorage.getItem('tab') ?? crypto.getRandomValues(new Uint32Array(2)).join('-')
  sessionStorage.setItem('tab', id)
  return id
}

/** Turns one of IndexedDB's requests into a promise. */
function finished<Result>(request: IDBRequest<Result>): Promise<Result> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(new Error('The browser could not use its storage.'))
  })
}

/**
 * Opens the storage and does one thing with it. It can be full or switched off, and then this gives
 * null: the app works without it, and only loses the video on a refresh.
 */
async function withStore<Result>(
  action: (store: IDBObjectStore) => Promise<Result>,
): Promise<Result | null> {
  try {
    const opening = indexedDB.open(DATABASE, 1)
    opening.onupgradeneeded = () => opening.result.createObjectStore(STORE)
    const database = await finished(opening)
    // Closes as soon as everything started below is done.
    const store = database.transaction(STORE, 'readwrite').objectStore(STORE)
    database.close()
    return await action(store)
  } catch {
    return null
  }
}

/** Keeps this video for a refresh, instead of the one before. */
export async function keepVideo(file: File): Promise<void> {
  const video: KeptVideo = { file, savedAt: Date.now() }
  await withStore((store) => finished(store.put(video, tabId())))
}

/** Forgets the video of this tab. */
export async function forgetVideo(): Promise<void> {
  await withStore((store) => finished(store.delete(tabId())))
}

/** The video chosen in this tab before the refresh, or null. Also clears out old ones. */
export function keptVideo(): Promise<File | null> {
  return withStore(async (store) => {
    const own = tabId()
    const kept: KeptVideo | undefined = await finished(store.get(own))
    for (const id of await finished(store.getAllKeys())) {
      const { savedAt }: KeptVideo = await finished(store.get(id))
      if (id !== own && Date.now() - savedAt > DAY) store.delete(id)
    }
    return kept?.file ?? null
  })
}
