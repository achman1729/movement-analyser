/**
 * Purpose: Keeps the logs on your device, so an error is still there after a refresh or a crash.
 * How it works: Every entry goes straight into IndexedDB, in a database of its own. Entries older
 * than a week are deleted, and so are the oldest ones when there are too many. Nothing is sent
 * anywhere.
 */
import { finished, withStore, type Place } from '../storage/database'

/** How serious an entry is. */
export type Level = 'info' | 'warn' | 'error'

/** The facts that belong to an entry, such as the model and the time it took. */
export type Details = Record<string, string | number | boolean | null>

/** One line in the logs. OpenSearch sorts by `@timestamp`, so that name is fixed. */
export interface LogEntry {
  '@timestamp': string
  /** Different for every entry, so loading the same file twice doesn't count anything double. */
  id: string
  /** The same for everything between opening the page and closing or refreshing it. */
  session: string
  level: Level
  /** What happened, in the same words every time, such as "analysis finished". */
  event: string
  details?: Details
  /** What went wrong, and where in the code. */
  error?: { message: string; stack?: string }
}

const LOGS: Place = {
  database: 'movement-analyser-logs',
  store: 'entries',
  // The browser numbers the entries, which keeps them in order.
  options: { autoIncrement: true },
}
const WEEK = 7 * 24 * 60 * 60 * 1000
const MOST_ENTRIES = 1000

/** Does one thing with the logs. A log that can't be kept is no reason to stop, or to log again. */
const withLogs = <Result>(action: (store: IDBObjectStore) => Promise<Result>) =>
  withStore(LOGS, action).catch(() => null)

/** Adds one entry. */
export async function keepEntry(entry: LogEntry): Promise<void> {
  await withLogs((store) => finished(store.add(entry)))
}

/** Everything in the logs, from old to new. */
export async function keptEntries(): Promise<LogEntry[]> {
  const entries = await withLogs((store) =>
    finished<LogEntry[]>(store.getAll() as IDBRequest<LogEntry[]>),
  )
  return entries ?? []
}

/** Deletes what is too old or too much. */
export async function tidyEntries(): Promise<void> {
  await withLogs(async (store) => {
    const keys = await finished(store.getAllKeys())
    const entries: LogEntry[] = await finished(store.getAll())
    const oldest = new Date(Date.now() - WEEK).toISOString()
    // Both lists run from old to new, so everything up to the first entry to keep can go.
    const recent = entries.findIndex((entry) => entry['@timestamp'] >= oldest)
    const first = Math.max(recent === -1 ? entries.length : recent, entries.length - MOST_ENTRIES)
    if (first > 0) await finished(store.delete(IDBKeyRange.upperBound(keys[first - 1])))
  })
}
