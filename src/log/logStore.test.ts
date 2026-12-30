/**
 * Purpose: Unit tests for logStore.ts.
 * How it works: fake-indexeddb stands in for the browser's storage. Runs with `pnpm test`, without a
 * browser.
 */
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { keepEntry, keptEntries, tidyEntries, type LogEntry } from './logStore'

const NOW = Date.parse('2026-12-30T12:00:00.000Z')
const DAY = 24 * 60 * 60 * 1000

const entry = (id: string, daysAgo = 0): LogEntry => ({
  '@timestamp': new Date(NOW - daysAgo * DAY).toISOString(),
  id,
  session: '1',
  level: 'info',
  event: 'page opened',
})
const ids = async () => (await keptEntries()).map(({ id }) => id)

beforeEach(() => {
  vi.stubGlobal('indexedDB', new IDBFactory())
  vi.stubGlobal('IDBKeyRange', IDBKeyRange)
  vi.spyOn(Date, 'now').mockReturnValue(NOW)
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('the logs', () => {
  it('stay in order, also when written at the same moment', async () => {
    await Promise.all(['a', 'b', 'c'].map((id) => keepEntry(entry(id))))
    expect(await ids()).toEqual(['a', 'b', 'c'])
    expect(await keptEntries()).toContainEqual(entry('a'))
  })

  it('lose what is older than a week', async () => {
    await keepEntry(entry('old', 8))
    await keepEntry(entry('recent', 6))
    await tidyEntries()
    expect(await ids()).toEqual(['recent'])
  })

  it('can all be too old', async () => {
    await keepEntry(entry('old', 9))
    await keepEntry(entry('also old', 8))
    await tidyEntries()
    expect(await ids()).toEqual([])
  })

  it('stay as they are when nothing is too old', async () => {
    await tidyEntries()
    await keepEntry(entry('recent'))
    await tidyEntries()
    expect(await ids()).toEqual(['recent'])
  })

  it('lose the oldest when there are too many', async () => {
    await Promise.all(Array.from({ length: 1002 }, (_, index) => keepEntry(entry(`${index}`))))
    await tidyEntries()
    const left = await ids()
    expect(left).toHaveLength(1000)
    expect(left[0]).toBe('2')
  })

  it('are empty when the storage does not work, without an error', async () => {
    vi.stubGlobal('indexedDB', undefined)
    await keepEntry(entry('lost'))
    await tidyEntries()
    expect(await keptEntries()).toEqual([])
  })
})
