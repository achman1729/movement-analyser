/**
 * Purpose: Opens IndexedDB, the browser's own storage on your device, for the files that use it.
 * How it works: The storage has a few stores, each a list of things under a key. Nothing in it ever
 * leaves the device. IndexedDB answers through events, and these two functions turn that into
 * promises.
 */

const DATABASE = 'movement-analyser'
/** Goes up by one whenever a store is added. */
const VERSION = 2
/** The video of each tab (keptVideo.ts), and the sets you analysed before (pastSets.ts). */
const STORES = ['chosen-videos', 'past-sets'] as const

/** Turns one of IndexedDB's requests into a promise. */
export function finished<Result>(request: IDBRequest<Result>): Promise<Result> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(new Error('The browser could not use its storage.'))
  })
}

/** Adds the stores that this device doesn't have yet. */
function addStores(database: IDBDatabase) {
  for (const name of STORES)
    if (!database.objectStoreNames.contains(name)) database.createObjectStore(name)
}

/**
 * Opens a store and does one thing with it. The storage can be full or switched off, and then this
 * gives null: the app works without it, and only forgets things.
 */
export async function withStore<Result>(
  name: (typeof STORES)[number],
  action: (store: IDBObjectStore) => Promise<Result>,
): Promise<Result | null> {
  try {
    const opening = indexedDB.open(DATABASE, VERSION)
    opening.onupgradeneeded = () => addStores(opening.result)
    const database = await finished(opening)
    // Closes as soon as everything started below is done.
    const store = database.transaction(name, 'readwrite').objectStore(name)
    database.close()
    return await action(store)
  } catch {
    return null
  }
}
