/**
 * Purpose: Unit tests for logFile.ts.
 * How it works: Runs with `pnpm test`, without a browser.
 */
import { expect, it } from 'vitest'
import { logFileName, logsToText } from './logFile'
import type { LogEntry } from './logStore'

const entry = (id: string): LogEntry => ({
  '@timestamp': '2026-12-30T07:36:41.000Z',
  id,
  session: '1',
  level: 'error',
  event: 'analysis failed',
  // A line break inside a text must not split the entry in two.
  error: { message: 'first line\nsecond line' },
})

it('puts every entry on one line', () => {
  const lines = logsToText([entry('1'), entry('2')]).split('\n')
  // The file ends with a line break, so the last piece is empty.
  expect(lines.pop()).toBe('')
  expect(lines.map((line) => JSON.parse(line))).toEqual([entry('1'), entry('2')])
})

it('is empty without entries', () => {
  expect(logsToText([])).toBe('')
})

it('names the file after the moment', () => {
  const name = logFileName(new Date('2026-12-30T07:36:41.123Z'))
  expect(name).toBe('logs-2026-12-30T07-36-41.ndjson')
})
