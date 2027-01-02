/**
 * Purpose: Unit tests for drawLift.ts.
 * How it works: A stand-in for the canvas writes down what gets drawn. Runs with `pnpm test`.
 */
import { expect, it, vi } from 'vitest'
import type { Skeleton } from '../engine/types'
import { drawLift } from './drawLift'

/** A pretend canvas where every drawing command is a mock. */
function fakeContext() {
  const target: Record<string, unknown> = { canvas: { width: 320, height: 640 } }
  return new Proxy(target, {
    get: (all, name: string) => (all[name] ??= vi.fn()),
  }) as unknown as CanvasRenderingContext2D
}

it('puts the video behind the skeleton, with the level line and the verdict on top', () => {
  const ctx = fakeContext()
  const picture = {} as ImageBitmap
  const skeleton: Skeleton = { leftKnee: { x: 100, y: 400, visibility: 1 } }
  drawLift(ctx, picture, skeleton, { x: 100, y: 400 }, ['Deep enough', 'Thigh 6° below level'])
  expect(ctx.arc).toHaveBeenCalledOnce()
  expect(ctx.drawImage).toHaveBeenCalledExactlyOnceWith(picture, 0, 0, 320, 640)
  expect(ctx.lineTo).toHaveBeenCalledExactlyOnceWith(320, 400)
  expect(vi.mocked(ctx.fillText).mock.calls.map(([text]) => text)).toEqual([
    'Deep enough',
    'Thigh 6° below level',
  ])
})

it('still shows the verdict without a video, a skeleton or a knee', () => {
  const ctx = fakeContext()
  drawLift(ctx, null, null, undefined, ['Deep enough'])
  expect(ctx.drawImage).not.toHaveBeenCalled()
  expect(ctx.arc).not.toHaveBeenCalled()
  expect(ctx.lineTo).not.toHaveBeenCalled()
  expect(ctx.fillText).toHaveBeenCalledOnce()
})
