/**
 * Purpose: Unit tests for log.ts and catchErrors.ts.
 * How it works: The storage and the console are stand-ins that note what they get. Runs with
 * `pnpm test`, without a browser.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { catchErrors } from './catchErrors'
import { currentSession, joinSession, log } from './log'
import { keepEntry, type LogEntry } from './logStore'

vi.mock('./logStore', () => ({ keepEntry: vi.fn() }))

/** The entries kept so far. */
const kept = (): LogEntry[] => vi.mocked(keepEntry).mock.calls.map(([entry]) => entry)

beforeEach(() => {
  for (const level of ['info', 'warn', 'error'] as const) {
    vi.spyOn(console, level).mockImplementation(() => {})
  }
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.mocked(keepEntry).mockClear()
})

describe('log', () => {
  it('keeps what happened, with its details', () => {
    log.info('analysis finished', { model: 'full', frames: 90 })
    const [entry] = kept()
    expect(entry).toMatchObject({
      level: 'info',
      event: 'analysis finished',
      details: { model: 'full', frames: 90 },
    })
    expect(new Date(entry['@timestamp']).toISOString()).toBe(entry['@timestamp'])
    expect(console.info).toHaveBeenCalledWith('analysis finished', { details: entry.details })
  })

  it('gives every entry its own id and the same session', () => {
    log.info('one')
    log.info('two')
    const [one, two] = kept()
    expect(one.id).not.toBe(two.id)
    expect(one.session).toBe(two.session)
  })

  it('can join the session of another part of the app', () => {
    joinSession('the page')
    expect(currentSession()).toBe('the page')
    log.info('model loaded')
    expect(kept()[0].session).toBe('the page')
  })

  it('keeps the message of an error, and where it came from', () => {
    const error = new Error('No GPU')
    log.warn('GPU unavailable', error, { model: 'full' })
    log.error('analysis failed', error)
    const [warning, failure] = kept()
    expect(warning).toMatchObject({ level: 'warn', details: { model: 'full' } })
    expect(failure.level).toBe('error')
    expect(failure.error).toEqual({ message: 'No GPU', stack: error.stack })
  })

  it('also takes things that are not errors', () => {
    log.error('analysis failed', 'just text')
    expect(kept()[0].error).toEqual({ message: 'just text' })
  })
})

describe('catchErrors', () => {
  /** A page that reports one event. */
  function report(name: string, details: object) {
    const page = new EventTarget()
    catchErrors(page)
    page.dispatchEvent(Object.assign(new Event(name), details))
    return kept()[0]
  }

  it('logs an error that nobody handled', () => {
    const entry = report('error', { error: new Error('Oops'), message: 'Uncaught Error: Oops' })
    expect(entry).toMatchObject({ event: 'unexpected error', error: { message: 'Oops' } })
  })

  it('logs the message when the error itself is hidden', () => {
    const entry = report('error', { error: null, message: 'Script error.' })
    expect(entry.error).toEqual({ message: 'Script error.' })
  })

  it('logs a promise that failed', () => {
    const entry = report('unhandledrejection', { reason: new Error('Too late') })
    expect(entry).toMatchObject({
      event: 'unexpected error in a promise',
      error: { message: 'Too late' },
    })
  })

  it('logs what the security header stops: what, by which rule, and which code tried it', () => {
    const entry = report('securitypolicyviolation', {
      effectiveDirective: 'connect-src',
      blockedURI: 'https://thief.example/steal?joints=1',
      sourceFile: 'https://app.example/assets/index.js',
      lineNumber: 12,
    })
    expect(entry).toMatchObject({
      level: 'warn',
      event: 'blocked by the security header',
      details: {
        rule: 'connect-src',
        blocked: 'https://thief.example/steal',
        file: 'https://app.example/assets/index.js',
        line: 12,
      },
    })
  })

  it('also logs a stop without a known source', () => {
    const entry = report('securitypolicyviolation', {
      effectiveDirective: 'script-src-elem',
      blockedURI: 'inline',
      sourceFile: null,
      lineNumber: 0,
    })
    expect(entry.details).toMatchObject({ blocked: 'inline', file: '' })
  })

  it("doesn't warn about MediaPipe's usage reports, which are stopped on purpose", () => {
    const entry = report('securitypolicyviolation', {
      effectiveDirective: 'connect-src',
      blockedURI: 'https://odml.pa.googleapis.com/v1/log',
    })
    expect(entry).toMatchObject({ level: 'info', event: 'usage report stopped' })
  })
})
