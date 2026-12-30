/**
 * Purpose: Follows the replay: draws the skeleton over the video and shows the angles of that frame.
 * How it works: It hears about every picture the video shows (video/followVideo.ts), up to 60 times a
 * second. That's why it's a component of its own: only this small panel is built again each time,
 * and not the whole page.
 */
import { Paper, Typography } from '@mui/material'
import { type RefObject, useEffect, useMemo, useState } from 'react'
import { ANGLE_NAMES, measureAngles, type AngleName } from '../engine/angles'
import { frameIndexAt, frameTime, type Recording } from '../engine/recording'
import { followVideo } from '../video/followVideo'
import { showSkeleton } from './drawSkeleton'

interface FramePanelProps {
  recording: Recording
  player: HTMLVideoElement
  /** The canvas that lies over the player. */
  canvasRef: RefObject<HTMLCanvasElement | null>
}

/** What the page calls each angle. */
const LABELS: Record<AngleName, string> = {
  knee: 'knee',
  hip: 'hip',
  thigh: 'thigh',
  torso: 'torso lean',
  shin: 'shin lean',
}

/** One angle as people read it, such as "knee 92°". */
function describe(name: AngleName, angle: number | null): string {
  const value = angle === null ? 'not visible' : `${Math.round(angle)}°`
  return `${LABELS[name]} ${value}`
}

export function FramePanel({ recording, player, canvasRef }: Readonly<FramePanelProps>) {
  const { frames, fps } = recording
  // The frame on screen.
  const [index, setIndex] = useState(0)
  // The skeleton shows what the model found. The angles come from the joints after cleaning.
  const { side, angles } = useMemo(() => measureAngles(frames, fps), [frames, fps])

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
  )
}
