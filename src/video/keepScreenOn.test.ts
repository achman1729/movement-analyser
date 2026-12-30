/**
 * Purpose: Unit tests for keepScreenOn.ts.
 * How it works: A stand-in for the browser gives out wake locks, or refuses to. Runs with
 * `pnpm test`, without a browser.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { keepScreenOn } from './keepScreenOn'

const release = vi.fn()
const request = vi.fn()
let page: EventTarget & { hidden: boolean }

/** Switches to another tab, or back to this one. */
function setHidden(hidden: boolean) {
  page.hidden = hidden
  page.dispatchEvent(new Event('visibilitychange'))
}

/** Lets the promises that are waiting go on. */
const settle = () => new Promise((resolve) => setTimeout(resolve))

beforeEach(() => {
  page = Object.assign(new EventTarget(), { hidden: false })
  vi.stubGlobal('document', page)
  vi.stubGlobal('navigator', { wakeLock: { request } })
  release.mockReset().mockResolvedValue(undefined)
  request.mockReset().mockResolvedValue({ release })
})
afterEach(() => vi.unstubAllGlobals())

describe('keepScreenOn', () => {
  it('keeps the screen on until the end', async () => {
    const letSleep = keepScreenOn()
    await settle()
    expect(request).toHaveBeenCalledExactlyOnceWith('screen')
    expect(release).not.toHaveBeenCalled()
    letSleep()
    expect(release).toHaveBeenCalledOnce()
  })

  it('asks again when you come back to the tab, but not after the end', async () => {
    const letSleep = keepScreenOn()
    setHidden(true)
    expect(request).toHaveBeenCalledOnce()
    setHidden(false)
    expect(request).toHaveBeenCalledTimes(2)
    await settle()
    letSleep()
    setHidden(false)
    expect(request).toHaveBeenCalledTimes(2)
  })

  it('gives the lock back when it comes after the end', async () => {
    keepScreenOn()()
    await settle()
    expect(release).toHaveBeenCalledOnce()
  })

  it('does without when the browser refuses or has no such lock', async () => {
    request.mockRejectedValue(new Error('battery low'))
    const letSleep = keepScreenOn()
    await settle()
    letSleep()
    vi.stubGlobal('navigator', {})
    keepScreenOn()()
    expect(request).toHaveBeenCalledOnce()
    expect(release).not.toHaveBeenCalled()
  })

  it('ignores a lock the browser has already taken back', async () => {
    release.mockRejectedValue(new Error('gone'))
    const letSleep = keepScreenOn()
    await settle()
    letSleep()
    await settle()
    expect(release).toHaveBeenCalledOnce()
  })
})
