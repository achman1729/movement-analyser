/**
 * Purpose: Follows the replay: draws the skeleton over the video and shows the angles of that frame.
 * How it works: It hears about every picture the video shows (video/followVideo.ts), up to 60 times a
 * second. That's why it's a component of its own: only this small panel is built again each time,
 * and not the whole page.
 */
import { Paper, Typography } from '@mui/material'
import { type RefObject, useEffect, useMemo, useState } from 'react'
import { nearSide, sideAngles, type Side } from '../engine/angles'
import { cleanFrames } from '../engine/clean'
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
function describe(skeleton: Skeleton | null, side: Side): string {
  if (!skeleton) return 'No person found in this frame.'
  const { knee, hip } = sideAngles(skeleton, side)
  return `Near side: ${side} · knee ${formatAngle(knee)} · hip ${formatAngle(hip)}`
}

export function FramePanel({ recording, player, canvasRef }: Readonly<FramePanelProps>) {
  const { frames, fps } = recording
  // The frame on screen.
  const [index, setIndex] = useState(0)
  // The skeleton shows what the model found. The angles come from the joints after cleaning.
  const clean = useMemo(() => cleanFrames(frames, fps), [frames, fps])
  const side = useMemo(() => nearSide(frames), [frames])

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
      <Typography>{describe(clean[index], side)}</Typography>
    </Paper>
  )
}
