/**
 * Purpose: Lets the app keep things in IndexedDB, the browser's own storage on your device.
 * How it works: IndexedDB answers through events, and this turns those into promises. The storage
 * can be full or switched off, and then the promise fails.
 */

/** Turns one of IndexedDB's requests into a promise. */
export function finished<Result>(request: IDBRequest<Result>): Promise<Result> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(new Error('The browser could not use its storage.'))
  })
}

/** Where something is kept: a database with one list in it. */
export interface Place {
  database: string
  store: string
  /** How the list is set up the first time, such as numbering what goes in. */
  options?: IDBObjectStoreParameters
}

/** Opens the storage and does one thing with it. */
export async function withStore<Result>(
  { database: name, store: storeName, options }: Place,
  action: (store: IDBObjectStore) => Promise<Result>,
): Promise<Result> {
  const opening = indexedDB.open(name, 1)
  opening.onupgradeneeded = () => opening.result.createObjectStore(storeName, options)
  const database = await finished(opening)
  // Closes as soon as everything started below is done.
  const store = database.transaction(storeName, 'readwrite').objectStore(storeName)
  database.close()
  return action(store)
}
