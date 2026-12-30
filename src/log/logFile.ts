/**
 * Purpose: Turns the logs into a file you can save, read and load into OpenSearch.
 * How it works: Every entry is one line of JSON, from old to new. Programs that read logs know this
 * format as NDJSON. `pnpm logs:load` puts such a file into OpenSearch.
 */
import type { LogEntry } from './logStore'

/** The text of the file. */
export function logsToText(entries: LogEntry[]): string {
  return entries.map((entry) => `${JSON.stringify(entry)}\n`).join('')
}

/** A name with the moment in it, such as logs-2026-12-30T07-36-41.ndjson. */
export function logFileName(now: Date): string {
  return `logs-${now.toISOString().slice(0, 19).replaceAll(':', '-')}.ndjson`
}
