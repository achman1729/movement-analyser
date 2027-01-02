/**
 * Purpose: The recording: every frame's joints for one video, and how to save it to a file.
 * How it works: Analysing a clip fills one Recording. Replaying and saving then read that instead of
 * the video. The timing functions match frame numbers to moments in the video, so reading and
 * replaying always agree.
 */
import { JOINT_NAMES, type JointName, type Point, type Skeleton } from './types'

/** The exercise in the video. The squat is the only one so far. */
export type Exercise = 'squat'

/** Which side of the lifter the camera filmed. */
export type CameraView = 'side' | 'front' | 'back'

/** Where the bar went. It's only there after you marked the plate. */
export interface Bar {
  /** How wide the plate is, in video pixels. */
  plate: number
  /** The middle of the plate in every frame. Null where it was hidden, or outside the reps. */
  points: (Point | null)[]
}

/** Everything the app keeps about one analysed video. */
export interface Recording {
  /** File name of the video. */
  clip: string
  exercise: Exercise
  view: CameraView
  /** The pose model that found the joints, such as "mediapipe-full". */
  model: string
  /** Frames read per second of video. */
  fps: number
  /** The video's size in pixels. Joints use the same units. */
  width: number
  height: number
  /** One entry per frame, in order. Null where the model found nobody. */
  frames: (Skeleton | null)[]
  bar?: Bar
}

/** How many frames to read from a video of this length, in seconds. */
export function frameCount(duration: number, fps: number): number {
  return Math.max(1, Math.round(duration * fps))
}

/**
 * When to read a frame, in seconds: a third of the way into its slot. At the very start, rounding
 * could land on the frame before; in the middle, two frames meet if the clip has twice the rate.
 */
export function frameTime(index: number, fps: number): number {
  return (index + 1 / 3) / fps
}

/** Which frame is showing at a moment in the video. */
export function frameIndexAt(time: number, fps: number, count: number): number {
  // Browsers round frame times down a little, so lean towards the later frame.
  const index = Math.floor(time * fps + 0.01)
  return Math.min(count - 1, Math.max(0, index))
}

// In a file, joints and points are plain lists of numbers, which take far less space than objects.
type SavedJoint = [x: number, y: number, visibility: number]
type SavedPoint = [x: number, y: number]

/** A recording as saved to a file. Joints are listed once, then each frame holds them in that order. */
interface RecordingFile extends Omit<Recording, 'exercise' | 'frames' | 'bar'> {
  format: 'movement-analyser-recording'
  version: 1
  /** Older files don't have it. They are all squats. */
  exercise?: Exercise
  joints: JointName[]
  frames: ((SavedJoint | null)[] | null)[]
  /** Each frame's back line. Older files don't have it. */
  backLines?: ((SavedPoint | null)[] | null)[]
  bar?: { plate: number; points: (SavedPoint | null)[] }
}

/** Rounds to a number of decimal places, which keeps the files small. */
const round = (value: number, places: number) => Number(value.toFixed(places))

const savePoint = (p: Point | null): SavedPoint | null => p && [round(p.x, 1), round(p.y, 1)]
const readPoint = (p: SavedPoint | null): Point | null => p && { x: p[0], y: p[1] }

/** Turns a recording into the text of a JSON file. */
export function recordingToJson(recording: Recording): string {
  const { frames, bar, ...details } = recording
  const header: Omit<RecordingFile, 'frames' | 'backLines'> = {
    format: 'movement-analyser-recording',
    version: 1,
    ...details,
    joints: [...JOINT_NAMES],
    ...(bar && { bar: { plate: bar.plate, points: bar.points.map(savePoint) } }),
  }
  // One frame per line, so editors and git can cope with the file.
  const lines = frames.map((skeleton) =>
    JSON.stringify(
      skeleton &&
        JOINT_NAMES.map((name): SavedJoint | null => {
          const joint = skeleton[name]
          return joint ? [round(joint.x, 1), round(joint.y, 1), round(joint.visibility, 3)] : null
        }),
    ),
  )
  const backLines = frames.map((skeleton) => {
    return JSON.stringify(skeleton?.back?.map(savePoint) ?? null)
  })
  // Take the closing bracket off the header, add both lists, then close it again.
  const start = JSON.stringify(header).slice(0, -1)
  return `${start},"frames":[\n${lines.join(',\n')}\n],"backLines":[\n${backLines.join(',\n')}\n]}\n`
}

/** Reads a saved recording back. Throws an error if the text is some other JSON file. */
export function recordingFromJson(text: string): Recording {
  const file = JSON.parse(text) as RecordingFile
  if (file.format !== 'movement-analyser-recording' || file.version !== 1) {
    throw new Error('This file is not a movement analyser recording.')
  }
  const { clip, exercise = 'squat', view, model, fps, width, height, joints } = file
  const frames = file.frames.map((saved, index) => {
    if (!saved) return null
    // Give each list of numbers its joint name back.
    const skeleton: Skeleton = {}
    joints.forEach((name, i) => {
      const joint = saved[i]
      if (joint) skeleton[name] = { x: joint[0], y: joint[1], visibility: joint[2] }
    })
    const back = file.backLines?.[index]
    if (back) skeleton.back = back.map(readPoint)
    return skeleton
  })
  const bar = file.bar && { plate: file.bar.plate, points: file.bar.points.map(readPoint) }
  return { clip, exercise, view, model, fps, width, height, frames, ...(bar && { bar }) }
}
