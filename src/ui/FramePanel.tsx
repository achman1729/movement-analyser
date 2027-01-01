/**
 * Purpose: Follows the replay: draws the skeleton over the video and shows the angles of that frame,
 * with the warnings, the form checks and the reps above it and a chart of the whole set below.
 * How it works: It hears about every picture the video shows (video/followVideo.ts), up to 60 times a
 * second. That's why it's a component of its own: only this small panel is built again each time,
 * and not the whole page.
 */
import { Alert, Paper, Typography } from '@mui/material'
import { lazy, type RefObject, Suspense, useEffect, useMemo, useState } from 'react'
import { ANGLE_LABELS, ANGLE_NAMES, measureAngles, type AngleName } from '../engine/angles'
import { checkClip } from '../engine/checkClip'
import { measureReps } from '../engine/measureReps'
import { frameIndexAt, frameTime, type Recording } from '../engine/recording'
import { followVideo } from '../video/followVideo'
import { CheckPanel } from './CheckPanel'
import { describeProblems } from './describeProblems'
import { showSkeleton } from './drawSkeleton'
import { RepPanel } from './RepPanel'

interface FramePanelProps {
  recording: Recording
  player: HTMLVideoElement
  /** The canvas that lies over the player. */
  canvasRef: RefObject<HTMLCanvasElement | null>
}

/** The chart. Its code is loaded the first time it's shown. */
const AngleChart = lazy(() => import('./AngleChart'))

/** One angle as people read it, such as "knee 92°". */
function describe(name: AngleName, angle: number | null): string {
  const value = angle === null ? 'not visible' : `${Math.round(angle)}°`
  return `${ANGLE_LABELS[name].toLowerCase()} ${value}`
}

export function FramePanel({ recording, player, canvasRef }: Readonly<FramePanelProps>) {
  const { frames, fps, view } = recording
  // The frame on screen.
  const [index, setIndex] = useState(0)
  // The skeleton shows what the model found. The angles come from the joints after cleaning.
  const set = useMemo(() => measureAngles(frames, fps), [frames, fps])
  const reps = useMemo(() => measureReps(set, fps), [set, fps])
  const problems = useMemo(
    () => describeProblems(checkClip(frames, set, view)),
    [frames, set, view],
  )
  const { side, angles } = set

  useEffect(
    () =>
      followVideo(player, (time) => {
        const shown = frameIndexAt(time, fps, frames.length)
        showSkeleton(canvasRef.current, frames[shown])
        setIndex(shown)
      }),
    [player, canvasRef, frames, fps],
  )

  return (
    <>
      {problems.map((problem) => (
        // Not an alert, because nothing went wrong in the app itself.
        <Alert key={problem} severity="warning" role="note">
          {problem}
        </Alert>
      ))}
      {/* From the front or the back, the angles that the checks need can't be seen. */}
      {reps.length > 0 && view === 'side' && <CheckPanel reps={reps} fps={fps} player={player} />}
      <RepPanel reps={reps} index={index} total={frames.length} fps={fps} player={player} />
      <Paper component="section" variant="outlined" sx={{ p: 2 }}>
        <Typography>
          Frame {index + 1} of {frames.length} · {frameTime(index, fps).toFixed(2)} s
        </Typography>
        <Typography>
          {frames[index]
            ? [
                `Near side: ${side}`,
                ...ANGLE_NAMES.map((name) => describe(name, angles[name][index])),
              ].join(' · ')
            : 'No person found in this frame.'}
        </Typography>
      </Paper>
      <Suspense>
        <AngleChart angles={angles} fps={fps} player={player} />
      </Suspense>
    </>
  )
}
