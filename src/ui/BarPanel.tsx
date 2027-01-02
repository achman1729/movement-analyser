/**
 * Purpose: The card that follows the barbell, and shows how far it moved forward or back in each rep.
 * How it works: You press the middle and the edge of the plate once, on the frame where the first rep
 * starts. Then the video is read again to follow that plate (video/followBar.ts). The path is kept
 * with the joints. So a set from before still shows it, but can't get a new one without its video.
 */
import {
  Alert,
  Button,
  Chip,
  LinearProgress,
  List,
  ListItem,
  Paper,
  Stack,
  Typography,
} from '@mui/material'
import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { SetAngles } from '../engine/angles'
import { measureBar } from '../engine/barPath'
import { frameTime, type Bar } from '../engine/recording'
import type { Rep } from '../engine/reps'
import type { Point } from '../engine/types'
import { errorMessage } from '../errorMessage'
import { followBar } from '../video/followBar'
import { jumpTo, type Player } from '../video/followVideo'
import { createFrameReader } from '../video/readFrame'
import { describeBar, describeDrift, momentOf } from './describeBar'
import { MarkFrame } from './MarkFrame'
import { describePlate, plateWidth } from './placePoints'

/** What to press, in this order. */
const PROMPTS = ['Press the middle of the plate.', 'Press the outer edge of the plate.']

/** The video of the set, while it's there. */
export interface Filmed {
  video: HTMLVideoElement
  file: File
  /** The place on top of the video, where you mark the plate. */
  overlay: HTMLElement
  /** Keeps the path once it's found. */
  onBar: (bar: Bar) => void
}

interface BarPanelProps {
  set: SetAngles
  /** The reps of the set, at least one. */
  reps: Rep[]
  bar: Bar | undefined
  fps: number
  player: Player
  /** Null for a set from before, because only its joints were kept. */
  filmed: Filmed | null
}

type Step =
  | { name: 'ready' }
  | { name: 'marking' }
  | { name: 'following'; done: number; total: number }
  | { name: 'failed'; message: string }

/** The button to mark the plate, and everything up to the path. */
function FollowBar({
  reps,
  fps,
  total,
  again,
  filmed: { video, file, overlay, onBar },
}: Readonly<{ reps: Rep[]; fps: number; total: number; again: boolean; filmed: Filmed }>) {
  const [step, setStep] = useState<Step>({ name: 'ready' })
  const abortRef = useRef<AbortController | null>(null)
  // Another video or another analysis makes this one pointless.
  useEffect(() => () => abortRef.current?.abort(), [])
  const from = reps[0].start
  const to = reps[reps.length - 1].end

  /** Waits until the video shows the start of the first rep, and opens that frame. */
  async function handleMark() {
    video.pause()
    const { bitmap } = await createFrameReader(video)(frameTime(from, fps))
    bitmap.close()
    setStep({ name: 'marking' })
  }

  async function handleKeep(points: Point[]) {
    const controller = new AbortController()
    abortRef.current = controller
    const show = (done: number, all: number) => setStep({ name: 'following', done, total: all })
    show(0, to - from + 1)
    try {
      const [middle] = points
      const plate = plateWidth(points)
      const options = { total, fps, from, to, middle, plate, onFrame: show }
      const bar = await followBar(video, file, options, controller.signal)
      onBar(bar)
      setStep({ name: 'ready' })
      jumpTo(video, frameTime(reps[0].bottom, fps))
    } catch (error) {
      if (controller.signal.aborted) setStep({ name: 'ready' })
      else setStep({ name: 'failed', message: errorMessage(error) })
    }
  }

  return (
    <>
      {step.name === 'failed' && <Alert severity="error">{step.message}</Alert>}
      {step.name === 'following' && (
        <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
          <Button variant="outlined" onClick={() => abortRef.current!.abort()}>
            Stop
          </Button>
          <LinearProgress
            variant="determinate"
            value={(100 * step.done) / step.total}
            aria-label="Frames followed"
            sx={{ flexGrow: 1 }}
          />
        </Stack>
      )}
      {(step.name === 'ready' || step.name === 'failed') && (
        <Button variant="outlined" onClick={handleMark} sx={{ alignSelf: 'flex-start' }}>
          {again ? 'Mark the plate again' : 'Mark the plate'}
        </Button>
      )}
      {step.name === 'marking' &&
        createPortal(
          <MarkFrame
            player={video}
            prompts={PROMPTS}
            keepLabel={describePlate}
            onKeep={handleKeep}
            onCancel={() => setStep({ name: 'ready' })}
          >
            {([middle, edge], line) =>
              edge && (
                <circle
                  cx={middle.x}
                  cy={middle.y}
                  r={plateWidth([middle, edge]) / 2}
                  fill="none"
                  stroke="#22d3ee"
                  strokeWidth={line}
                />
              )
            }
          </MarkFrame>,
          overlay,
        )}
    </>
  )
}

/** How far the bar went in each rep. Pressing one takes the video to that moment. */
function BarRows({
  set,
  reps,
  bar,
  fps,
  player,
}: Readonly<Omit<BarPanelProps, 'filmed'>> & { bar: Bar }) {
  const drifts = useMemo(() => reps.map((rep) => measureBar(set, bar, rep)), [set, reps, bar])
  return (
    <>
      <Typography>{describeBar(drifts)}</Typography>
      <List dense disablePadding aria-label="Bar in each rep">
        {drifts.map((drift, index) => (
          <ListItem key={reps[index].bottom} disableGutters>
            <Button
              size="small"
              onClick={() => jumpTo(player, frameTime(momentOf(drift, reps[index]), fps))}
            >
              Rep {index + 1}
            </Button>
            <Typography>{describeDrift(drift)}</Typography>
          </ListItem>
        ))}
      </List>
    </>
  )
}

export const BarPanel = memo(function BarPanel({ filmed, ...rest }: Readonly<BarPanelProps>) {
  const { set, reps, bar, fps } = rest
  // Nothing to show, and no video to find it in.
  if (!bar && !filmed) return null
  return (
    <Paper component="section" aria-label="Bar path" variant="outlined" sx={{ p: 2 }}>
      <Stack spacing={1}>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <Typography variant="h6" component="h2">
            Bar path
          </Typography>
          <Chip label="Trial" size="small" color="warning" variant="outlined" />
        </Stack>
        <Typography variant="body2" color="textSecondary">
          For a squat with a barbell. It counts on full-size plates, which are 45 cm wide. With
          smaller ones, the centimetres come out too large.
        </Typography>
        {bar && <BarRows {...rest} bar={bar} />}
        {filmed && (
          <FollowBar
            reps={reps}
            fps={fps}
            total={set.joints.length}
            again={bar !== undefined}
            filmed={filmed}
          />
        )}
      </Stack>
    </Paper>
  )
})
