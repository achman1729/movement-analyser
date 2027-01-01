/**
 * Purpose: Unit test for stillPlayer.ts.
 * How it works: It follows the stand-in the way the panels do. Runs with `pnpm test`, without a
 * browser.
 */
import { expect, it, vi } from 'vitest'
import { followVideo, jumpTo } from './followVideo'
import { StillPlayer } from './stillPlayer'

it('reports every jump, until it is stopped', () => {
  const player = new StillPlayer()
  const onTime = vi.fn()
  const stop = followVideo(player, onTime)
  jumpTo(player, 1.5)
  stop()
  jumpTo(player, 2)
  expect(onTime.mock.calls).toEqual([[0], [1.5]])
})
