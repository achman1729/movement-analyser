/**
 * Purpose: Unit tests for angles.ts.
 * How it works: It measures a made-up skeleton at the bottom of a squat, where the answers are
 * known. Runs with `pnpm test`, without a browser.
 */
import { describe, expect, it } from 'vitest'
import drawnSquat from '/fixtures/drawn-squat-3s.json?raw'
import { ANGLE_NAMES, measureAngles, nearSide, type AngleName } from './angles'
import { KNEE_OFFSET } from './correctKnee'
import { recordingFromJson } from './recording'
import type { Joint, Skeleton } from './types'

const joint = (x: number, y: number, visibility = 0.9): Joint => ({ x, y, visibility })

// The bottom of a squat filmed from the left: thigh level, shin and torso leaning forward.
// The right side is behind the body, so the model sees it poorly.
const squatBottom: Skeleton = {
  leftShoulder: joint(300, 200),
  leftHip: joint(200, 400),
  leftKnee: joint(400, 400),
  leftAnkle: joint(380, 600),
  rightShoulder: joint(310, 205, 0.3),
  rightHip: joint(210, 405, 0.3),
  rightKnee: joint(410, 405, 0.3),
  rightAnkle: joint(390, 605, 0.3),
}

describe('nearSide', () => {
  it('picks the side the model sees best', () => {
    expect(nearSide([squatBottom])).toBe('left')
  })

  it('picks the right side when that one is clearer', () => {
    const mirrored: Skeleton = {
      leftHip: joint(0, 0, 0.2),
      leftKnee: joint(0, 0, 0.2),
      rightHip: joint(0, 0, 0.9),
      rightKnee: joint(0, 0, 0.9),
    }
    expect(nearSide([mirrored])).toBe('right')
    // One frame doesn't outweigh the rest of the set, and an empty one says nothing.
    expect(nearSide([squatBottom, null, mirrored, squatBottom])).toBe('left')
  })
})

describe('measureAngles', () => {
  /** Measures a set in which nobody moves, and gives the angles of its middle frame. */
  function measure(skeleton: Skeleton) {
    const { side, angles } = measureAngles(Array(9).fill(skeleton), 30)
    const at = (name: AngleName) => angles[name][4]
    return {
      side,
      knee: at('knee'),
      hip: at('hip'),
      thigh: at('thigh'),
      torso: at('torso'),
      shin: at('shin'),
    }
  }
  const feet = { leftHeel: joint(370, 620), leftToe: joint(450, 620) }

  it('measures five angles on the near side', () => {
    const angles = measure({ ...squatBottom, ...feet })
    expect(angles.side).toBe('left')
    // 84.29 between the three points, minus the correction.
    expect(angles.knee).toBeCloseTo(84.29 - KNEE_OFFSET, 1)
    expect(angles.hip).toBeCloseTo(63.43, 1)
    expect(angles.thigh).toBeCloseTo(0, 5)
    expect(angles.torso).toBeCloseTo(26.57, 1)
    expect(angles.shin).toBeCloseTo(5.71, 1)
  })

  it('gives the same angles to someone facing left', () => {
    const mirror = (skeleton: Skeleton) =>
      Object.fromEntries(
        Object.entries(skeleton).map(([name, at]) => [
          name,
          { ...(at as Joint), x: 1000 - (at as Joint).x },
        ]),
      )
    const lifter = { ...squatBottom, ...feet }
    const [right, left] = [measure(lifter), measure(mirror(lifter))]
    for (const name of ANGLE_NAMES) expect(left[name]).toBeCloseTo(right[name]!, 5)
  })

  it('goes below 0 when the hip sinks below the knee, or the shin leans back', () => {
    const { thigh, shin } = measure({
      ...squatBottom,
      ...feet,
      leftHip: joint(200, 450),
      leftAnkle: joint(420, 600),
    })
    expect(thigh).toBeCloseTo(-14.04, 1)
    expect(shin).toBeCloseTo(-5.71, 1)
  })

  it('gives null for what it cannot see', () => {
    // Without feet it can't tell forwards from backwards.
    expect(measure(squatBottom)).toMatchObject({ torso: null, shin: null })
    expect(measure({ ...squatBottom, ...feet, leftKnee: undefined })).toMatchObject({
      knee: null,
      hip: null,
      thigh: null,
      shin: null,
    })
    expect(measureAngles([null], 30).angles.knee).toEqual([null])
  })

  it('gives null when two joints land on the same spot', () => {
    const { knee, hip } = measure({ ...squatBottom, leftAnkle: joint(400, 400) })
    expect(knee).toBeNull()
    expect(hip).toBeCloseTo(63.43, 1)
  })

  it('follows a whole recorded squat', () => {
    const { frames, fps } = recordingFromJson(drawnSquat)
    const { angles } = measureAngles(frames, fps)
    const rounded = (index: number) => ANGLE_NAMES.map((name) => Math.round(angles[name][index]!))
    // Knee, hip, thigh, torso and shin: standing, and at the bottom of the squat.
    expect(rounded(0)).toEqual([159, 163, 79, 7, 9])
    expect(rounded(45)).toEqual([57, 50, -3, 38, 24])
  })
})
