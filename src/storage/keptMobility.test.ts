/**
 * Purpose: Unit tests for keptMobility.ts.
 * How it works: A list in memory stands in for the browser's localStorage. Runs with `pnpm test`,
 * without a browser.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { keepMobility, keptMobility } from './keptMobility'

const MOBILITY = { thigh: 15, squats: 3, spread: 2, heelsUp: 0, date: '2027-01-01' }
const kept = new Map<string, string>()

beforeEach(() => {
  kept.clear()
  vi.stubGlobal('localStorage', {
    getItem: (name: string) => kept.get(name) ?? null,
    setItem: (name: string, value: string) => kept.set(name, value),
    removeItem: (name: string) => kept.delete(name),
  })
})
afterEach(() => vi.unstubAllGlobals())

it('keeps the result until you delete it', () => {
  expect(keptMobility()).toBeNull()
  keepMobility(MOBILITY)
  expect(keptMobility()).toEqual(MOBILITY)
  keepMobility(null)
  expect(keptMobility()).toBeNull()
})

it('ignores anything that is not a result', () => {
  kept.set('mobility', '{"thigh":"high"}')
  expect(keptMobility()).toBeNull()
  kept.set('mobility', 'no JSON')
  expect(keptMobility()).toBeNull()
})

it('works without storage', () => {
  const blocked = () => {
    throw new Error('blocked')
  }
  vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked })
  expect(() => keepMobility(MOBILITY)).not.toThrow()
  expect(keptMobility()).toBeNull()
})
