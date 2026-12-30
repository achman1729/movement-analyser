/**
 * Purpose: Follows the replay: draws the skeleton over the video and shows the angles of that frame.
 * How it works: It hears about every picture the video shows (video/followVideo.ts), up to 60 times a
 * second. That's why it's a component of its own: only this small panel is built again each time,
 * and not the whole page.
 */
import { Paper, Typography } from '@mui/material'
import { type RefObject, useEffect, useState } from 'react'
import { sideAngles } from '../engine/angles'
import { frameIndexAt, frameTime, type Recording } from '../engine/recording'
import type { Skeleton } from '../engine/types'
import { followVideo } from '../video/followVideo'
import { showSkeleton } from './drawSkeleton'

interface FramePanelProps {
  recording: Recording
  player: HTMLVideoElement
  /** The canvas that lies over the player. */
  canvasRef: RefObject<HTMLCanvasElement | null>
}

/** An angle as people read it, such as "92°". */
function formatAngle(angle: number | null): string {
  return angle === null ? 'not visible' : `${Math.round(angle)}°`
}

/** One line about the joints. */
function describe(skeleton: Skeleton | null): string {
  if (!skeleton) return 'No person found in this frame.'
  const { side, knee, hip } = sideAngles(skeleton)
  return `Near side: ${side} · knee ${formatAngle(knee)} · hip ${formatAngle(hip)}`
}

export function FramePanel({ recording, player, canvasRef }: Readonly<FramePanelProps>) {
  const { frames, fps } = recording
  // The frame on screen.
  const [index, setIndex] = useState(0)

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
      <Typography>{describe(frames[index])}</Typography>
    </Paper>
  )
}
