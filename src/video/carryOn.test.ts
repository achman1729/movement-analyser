/**
 * Purpose: Unit tests for carryOn.ts.
 * How it works: The work counts to a number, and gets interrupted on the way. The page and the clock
 * are stand-ins, so a test can hide the page and let seconds pass at once. Runs with `pnpm test`,
 * without a browser.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { carryOn } from './carryOn'

let page: EventTarget & { hidden: boolean }
/** How far the work is. */
let count: number
let cancel: AbortController
const attempt = vi.fn<(signal: AbortSignal, alive: (patience: number) => void) => Promise<string>>()
const run = () => carryOn(attempt, () => count, cancel.signal)

/** Switches to another tab, or back to this one. */
function setHidden(hidden: boolean) {
  page.hidden = hidden
  page.dispatchEvent(new Event('visibilitychange'))
}

/** Work that shows one sign of life and then never answers again. */
const getStuck = (_signal: AbortSignal, alive: (patience: number) => void) => {
  alive(15)
  return new Promise<string>(() => {})
}

/** Work that gets one further and then fails. */
const failLater = () => {
  count++
  return Promise.reject(new Error('interrupted'))
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  page = Object.assign(new EventTarget(), { hidden: false })
  vi.stubGlobal('document', page)
  count = 0
  cancel = new AbortController()
  attempt.mockReset().mockResolvedValue('finished')
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('carryOn', () => {
  it('runs the work once when nothing goes wrong, and cleans up', async () => {
    expect(await run()).toBe('finished')
    expect(attempt).toHaveBeenCalledOnce()
    expect(attempt.mock.calls[0][0].aborted).toBe(true)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('starts again when the work fails halfway', async () => {
    attempt.mockImplementationOnce(failLater).mockImplementationOnce(failLater)
    expect(await run()).toBe('finished')
    expect(attempt).toHaveBeenCalledTimes(3)
  })

  it('gives up when an attempt gets nowhere', async () => {
    attempt.mockImplementationOnce(failLater).mockRejectedValue(new Error('really broken'))
    await expect(run()).rejects.toThrow('really broken')
    expect(attempt).toHaveBeenCalledTimes(2)
  })

  it('waits until you are back before it starts again', async () => {
    attempt.mockImplementationOnce(getStuck)
    const result = run()
    setHidden(true)
    await vi.advanceTimersByTimeAsync(60_000)
    expect(attempt).toHaveBeenCalledOnce()
    // The page can report a change while it is still hidden.
    setHidden(true)
    await vi.advanceTimersByTimeAsync(0)
    expect(attempt).toHaveBeenCalledOnce()
    setHidden(false)
    expect(await result).toBe('finished')
    expect(attempt).toHaveBeenCalledTimes(2)
  })

  it('starts again at once when you are already back', async () => {
    attempt.mockImplementationOnce(getStuck)
    const result = run()
    setHidden(true)
    setHidden(false)
    await vi.advanceTimersByTimeAsync(15_000)
    expect(await result).toBe('finished')
  })

  it('says so when it gets stuck while you are watching', async () => {
    attempt.mockImplementation(getStuck)
    const result = expect(run()).rejects.toThrow('got stuck')
    await vi.advanceTimersByTimeAsync(15_000)
    await result
  })

  it('is patient before the first sign of life, and after each one', async () => {
    attempt.mockImplementation(async (_signal, alive) => {
      const wait = (seconds: number) =>
        new Promise((resolve) => setTimeout(resolve, seconds * 1000))
      await wait(100)
      alive(60)
      await wait(59)
      alive(15)
      await wait(14)
      return 'slow'
    })
    const result = run()
    await vi.advanceTimersByTimeAsync(180_000)
    expect(await result).toBe('slow')
    expect(attempt).toHaveBeenCalledOnce()
  })

  it('stops when cancelled, also while it waits for you', async () => {
    attempt.mockImplementation(getStuck)
    const working = run()
    cancel.abort()
    await expect(working).rejects.toThrow('aborted')
    expect(attempt.mock.calls[0][0].aborted).toBe(true)

    cancel = new AbortController()
    page.hidden = true
    const waiting = run()
    await vi.advanceTimersByTimeAsync(0)
    const result = expect(waiting).rejects.toThrow('aborted')
    await vi.advanceTimersByTimeAsync(20_000)
    cancel.abort()
    await result
    expect(attempt).toHaveBeenCalledTimes(2)
  })
})
