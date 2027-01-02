/**
 * Purpose: Follows the replay: draws the skeleton over the video and shows the angles of that frame,
 * with the warnings, the form checks and the reps above it and a chart of the whole set below.
 * How it works: It hears about every picture the video shows (video/followVideo.ts), up to 60 times a
 * second. That's why it's a component of its own: only this small panel is built again each time,
 * and not the whole page.
 */
import { Alert, Paper, Typography } from '@mui/material'
import { lazy, type RefObject, Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { ANGLE_LABELS, ANGLE_NAMES, measureAngles, type AngleName } from '../engine/angles'
import { DEPTH_GOALS, DEPTH_TARGETS, limitOf, type DepthTarget } from '../engine/depth'
import { SQUAT_LIMITS } from '../engine/limits'
import { measureMobility, ownLimit, type Mobility } from '../engine/mobility'
import { checkClip } from '../engine/checkClip'
import { measureReps } from '../engine/measureReps'
import { frameIndexAt, frameTime, type Recording } from '../engine/recording'
import { keepMobility, keptMobility } from '../storage/keptMobility'
import type { PastSet } from '../storage/pastSets'
import { keepSetting, keptSetting } from '../storage/setting'
import { followVideo, type Player } from '../video/followVideo'
import { BarPanel, type Filmed } from './BarPanel'
import { CheckPanel } from './CheckPanel'
import { ComparePanel } from './ComparePanel'
import { DepthPanel } from './DepthPanel'
import { describeProblems } from './describeProblems'
import { drawBar } from './drawBar'
import { showSkeleton } from './drawSkeleton'
import { LiftPanel } from './LiftPanel'
import { OverlayPanel } from './OverlayPanel'
import { RepPanel } from './RepPanel'

interface FramePanelProps {
  recording: Recording
  /** What the recording is stored under, or null if the browser couldn't store it. */
  savedAs: PastSet | null
  player: Player
  /** The video, or null for a set from before. */
  filmed: Filmed | null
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

export function FramePanel({
  recording,
  savedAs,
  player,
  filmed,
  canvasRef,
}: Readonly<FramePanelProps>) {
  const { frames, fps, view, bar } = recording
  // The frame on screen.
  const [index, setIndex] = useState(0)
  // The skeleton shows what the model found. The angles come from the joints after cleaning.
  const set = useMemo(() => measureAngles(frames, fps), [frames, fps])

  // How deep your squats should be. Without a mobility check, chair height is enough.
  const [mobility, setMobility] = useState(keptMobility)
  const [target, setTarget] = useState<DepthTarget>(() =>
    mobility
      ? keptSetting('target', DEPTH_TARGETS, 'own')
      : keptSetting('target', DEPTH_GOALS, 'chair'),
  )
  useEffect(() => keepSetting('target', target), [target])
  const depthLimit = target === 'own' ? ownLimit(mobility!) : limitOf(target)
  const handleMobility = useCallback((result: Mobility | null) => {
    setMobility(result)
    keepMobility(result)
    setTarget(result ? 'own' : 'chair')
  }, [])

  // Someone who can't get halfway down still does squats.
  const highest = Math.max(SQUAT_LIMITS.halfway, depthLimit)
  const reps = useMemo(() => measureReps(set, fps, highest, bar), [set, fps, highest, bar])
  // For the mobility check, any depth counts.
  const found = useMemo(
    // That country writes a date as 2027-01-31.
    () => measureMobility(measureReps(set, fps, Infinity), new Date().toLocaleDateString('en-CA')),
    [set, fps],
  )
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
        if (bar) drawBar(canvasRef.current, bar, reps, shown)
        setIndex(shown)
      }),
    [player, canvasRef, frames, fps, bar, reps],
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
      {view === 'side' && (
        <DepthPanel
          target={target}
          onTarget={setTarget}
          mobility={mobility}
          found={found}
          onMobility={handleMobility}
        />
      )}
      {view === 'side' && reps.length > 0 && (
        <CheckPanel
          reps={reps}
          depthLimit={depthLimit}
          tracked={bar !== undefined}
          fps={fps}
          player={player}
        />
      )}
      {view === 'side' && <LiftPanel recording={recording} set={set} reps={reps} player={player} />}
      <RepPanel reps={reps} index={index} total={frames.length} fps={fps} player={player} />
      {view === 'side' && reps.length > 0 && (
        <BarPanel set={set} reps={reps} bar={bar} fps={fps} player={player} filmed={filmed} />
      )}
      {view === 'side' && reps.length > 1 && <OverlayPanel set={set} reps={reps} />}
      {view === 'side' && reps.length > 0 && (
        <ComparePanel reps={reps} savedAs={savedAs} highest={highest} />
      )}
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
