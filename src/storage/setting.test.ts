/**
 * Purpose: Unit tests for setting.ts.
 * How it works: A list in memory stands in for the browser's sessionStorage. Runs with `pnpm test`,
 * without a browser.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { log } from '../log/log'
import { keepSetting, keptSetting } from './setting'

const RATES = [
  [30, 'thirty'],
  [60, 'sixty'],
] as const

beforeEach(() => {
  const kept = new Map<string, string>()
  vi.stubGlobal('sessionStorage', {
    getItem: (name: string) => kept.get(name) ?? null,
    setItem: (name: string, value: string) => kept.set(name, value),
  })
})
afterEach(() => vi.unstubAllGlobals())

it('remembers a setting', () => {
  keepSetting('fps', 60)
  expect(keptSetting('fps', RATES, 30)).toBe(60)
})

it('uses the standard value for a new or unknown setting', () => {
  expect(keptSetting('fps', RATES, 30)).toBe(30)
  keepSetting('fps', 25)
  expect(keptSetting('fps', RATES, 30)).toBe(30)
})

it('uses the standard value when the browser blocks storage', () => {
  const warn = vi.spyOn(log, 'warn').mockImplementation(() => {})
  const blocked = () => {
    throw new Error('blocked')
  }
  vi.stubGlobal('sessionStorage', { getItem: blocked, setItem: blocked })
  keepSetting('fps', 60)
  expect(keptSetting('fps', RATES, 30)).toBe(30)
  expect(warn).toHaveBeenCalledTimes(2)
})
