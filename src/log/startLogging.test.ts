/**
 * Purpose: Unit tests for startLogging.ts.
 * How it works: It opens a pretend page, with stand-ins for the logger and its storage. Runs with
 * `pnpm test`, without a browser.
 */
import { afterEach, expect, it, vi } from 'vitest'
import { log } from './log'
import { tidyEntries } from './logStore'
import { startLogging } from './startLogging'

vi.mock('./log', () => ({ log: { info: vi.fn(), error: vi.fn() } }))
vi.mock('./logStore', () => ({ tidyEntries: vi.fn() }))

afterEach(() => {
  vi.clearAllMocks()
})

/** A page that has just started. */
const newPage = () =>
  Object.assign(new EventTarget(), {
    navigator: { userAgent: 'Test browser', hardwareConcurrency: 8 },
    innerWidth: 400,
    innerHeight: 800,
    isSecureContext: true,
  }) as unknown as Window

it('logs which browser and build opened the page, and clears old entries', () => {
  const page = newPage()
  startLogging(page)
  expect(tidyEntries).toHaveBeenCalledOnce()
  expect(log.info).not.toHaveBeenCalled()
  page.dispatchEvent(new Event('load'))
  expect(log.info).toHaveBeenCalledExactlyOnceWith(
    'page opened',
    expect.objectContaining({
      build: 'startLogging.ts',
      browser: 'Test browser',
      processors: 8,
      securePage: true,
      decoder: false,
    }),
  )
})

it('catches errors from the start', () => {
  const page = newPage()
  startLogging(page)
  page.dispatchEvent(Object.assign(new Event('error'), { error: new Error('Oops') }))
  expect(log.error).toHaveBeenCalledOnce()
})
