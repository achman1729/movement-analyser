/**
 * Purpose: Unit tests for checkClip.ts.
 * How it works: It makes up short videos of someone standing, with the shoulders further apart or
 * some joints hidden. Runs with `pnpm test`, without a browser.
 */
import { describe, expect, it } from 'vitest'
import { measureAngles } from './angles'
import { checkClip } from './checkClip'
import type { CameraView } from './recording'
import type { Joint, Skeleton } from './types'

const joint = (x: number, y: number, visibility = 0.9): Joint => ({ x, y, visibility })

/** Someone facing right, with a torso of 100 pixels. */
const person = (width = 10): Skeleton => ({
  leftShoulder: joint(0, 100),
  rightShoulder: joint(width, 100, 0.3),
  leftHip: joint(0, 200),
  leftKnee: joint(0, 300),
  leftAnkle: joint(0, 400),
  leftHeel: joint(-5, 410),
  leftToe: joint(20, 410),
})

const check = (frames: (Skeleton | null)[], view: CameraView = 'side') =>
  checkClip(frames, measureAngles(frames, 30), view)

const FINE = { wrongView: false, turned: false, hidden: [] }

describe('checkClip', () => {
  it('finds nothing wrong with a good video', () => {
    expect(check(Array(20).fill(person()))).toEqual(FINE)
  })

  it('sees that the camera was not side-on', () => {
    expect(check(Array(20).fill(person(30)))).toEqual(FINE)
    expect(check(Array(20).fill(person(31)))).toEqual({ ...FINE, turned: true })
  })

  it('only mentions the view when it was filmed from another side', () => {
    expect(check(Array(20).fill(person(80)), 'front')).toEqual({ ...FINE, wrongView: true })
  })

  it('names what was hidden for too long', () => {
    const noKnee = { ...person(), leftKnee: undefined }
    // At the end, so there is nothing to fill the gap with.
    const ending = (count: number) => [
      ...Array(20 - count).fill(person()),
      ...Array(count).fill(noKnee),
    ]
    expect(check(ending(2))).toEqual(FINE)
    expect(check(ending(3))).toEqual({ ...FINE, hidden: ['knee'] })
  })

  it('ignores the frames without anybody', () => {
    expect(check([...Array(10).fill(person()), ...Array(10).fill(null)])).toEqual(FINE)
    expect(check([null])).toEqual(FINE)
  })

  it('says nothing about the camera when the shoulders or the hip are never seen', () => {
    for (const part of ['leftShoulder', 'rightShoulder', 'leftHip'] as const) {
      expect(check([{ ...person(80), [part]: undefined }]).turned).toBe(false)
    }
  })
})
