/**
 * Purpose: Unit tests for download.ts.
 * How it works: Stand-ins take the place of the browser's links and addresses, and of its clock.
 * Runs with `pnpm test`, without a browser.
 */
import { afterEach, expect, it, vi } from 'vitest'
import { downloadText, nameFor } from './download'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('saves the text under the name, and cleans up a while later', async () => {
  vi.useFakeTimers()
  const link = { href: '', download: '', click: vi.fn() }
  vi.stubGlobal('document', { createElement: () => link })
  const create = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:joints')
  const revoke = vi.spyOn(URL, 'revokeObjectURL').mockReturnValue()

  downloadText('squat.json', '{"joints":[]}')
  expect(link).toMatchObject({ href: 'blob:joints', download: 'squat.json' })
  expect(link.click).toHaveBeenCalledOnce()
  expect(await (create.mock.calls[0][0] as Blob).text()).toBe('{"joints":[]}')

  expect(revoke).not.toHaveBeenCalled()
  vi.runAllTimers()
  expect(revoke).toHaveBeenCalledWith('blob:joints')
})

it('names files after their clip', () => {
  expect(nameFor('squat.01.mp4', '.json')).toBe('squat.01.json')
  expect(nameFor('squat-01.mp4', '.labels.json')).toBe('squat-01.labels.json')
})
