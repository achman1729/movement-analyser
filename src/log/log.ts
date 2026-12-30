/**
 * Purpose: Writes down what the app does, what goes wrong and how long things take.
 * How it works: `log.info`, `log.warn` and `log.error` make an entry, show it in the browser's
 * console and keep it on the device (logStore.ts). Logging never throws and never makes the app
 * wait. Don't call it for every frame, and leave out anything personal, such as the name of a video.
 */
import { errorMessage } from '../errorMessage'
import { keepEntry, type Details, type Level, type LogEntry } from './logStore'

/** A number that is different every time. */
const randomId = () => crypto.getRandomValues(new Uint32Array(2)).join('-')

/** The number of this visit to the page. */
let session = randomId()

/** The number of this visit, to hand over to a worker. */
export const currentSession = () => session

/** Lets a worker log under the visit of the page that started it. */
export function joinSession(id: string): void {
  session = id
}

/** Makes an entry, shows it and keeps it. */
function write(level: Level, event: string, rest: Pick<LogEntry, 'details' | 'error'>): void {
  const entry: LogEntry = {
    '@timestamp': new Date().toISOString(),
    id: randomId(),
    session,
    level,
    event,
    ...rest,
  }
  console[level](event, rest)
  void keepEntry(entry)
}

/** What went wrong, as text. Only real errors know where they came from. */
function describe(error: unknown): LogEntry['error'] {
  const message = errorMessage(error)
  return error instanceof Error && error.stack ? { message, stack: error.stack } : { message }
}

export const log = {
  /** Something worth knowing happened. */
  info(event: string, details?: Details): void {
    write('info', event, { details })
  },
  /** Something went wrong, but the app found a way around it. */
  warn(event: string, error: unknown, details?: Details): void {
    write('warn', event, { details, error: describe(error) })
  },
  /** Something went wrong, and you notice it. */
  error(event: string, error: unknown, details?: Details): void {
    write('error', event, { details, error: describe(error) })
  },
}
