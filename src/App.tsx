/**
 * Purpose: The whole page: choose a clip, analyse it, then pause anywhere to see your joints.
 * How it works: `status` says what the app is doing, and the page shows whatever fits that. Analyse
 * takes every frame through the model (video/analyseVideo.ts). After that, each time the video stops
 * on a frame, the joints found there are drawn on a canvas that lies exactly over the video. The
 * joints of the whole set can be saved as a file.
 * Material UI's components do the styling, with the theme in ui/theme.ts.
 */
import {
  Alert,
  Box,
  Button,
  Container,
  LinearProgress,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { type ChangeEvent, type SyntheticEvent, useEffect, useRef, useState } from 'react'
import { sideAngles } from './engine/angles'
import {
  frameIndexAt,
  frameTime,
  recordingToJson,
  type CameraView,
  type Recording,
} from './engine/recording'
import type { Skeleton } from './engine/types'
import { errorMessage } from './errorMessage'
import type { ModelVariant } from './pose/messages'
import { forgetVideo, keepVideo, keptVideo } from './storage/keptVideo'
import { keepSetting, keptSetting } from './storage/setting'
import { ChoiceField } from './ui/ChoiceField'
import { downloadText } from './ui/download'
import { drawSkeleton } from './ui/drawSkeleton'
import { TimingPanel } from './ui/TimingPanel'
import { analyseVideo, type Analysis } from './video/analyseVideo'

// The choices in the drop-down lists: the value the app uses, then the text people see.
const MODELS: [ModelVariant, string][] = [
  ['lite', 'Lite (fastest)'],
  ['full', 'Full'],
  ['heavy', 'Heavy (most accurate)'],
]
const FRAME_RATES: [number, string][] = [
  [30, '30'],
  [60, '60'],
]
const VIEWS: [CameraView, string][] = [
  ['side', 'Side'],
  ['front', 'Front'],
  ['back', 'Back'],
]

/** What the app is doing with the chosen video. Each step carries only the details it needs. */
type Status =
  | { step: 'idle' }
  | { step: 'loading' }
  | { step: 'running'; done: number; total: number }
  | { step: 'done'; analysis: Analysis }
  | { step: 'failed'; message: string }

/** The video and the drawing fill the same box, one on top of the other. */
const LAYER = { position: 'absolute', inset: 0, width: '100%', height: '100%' } as const

/** Draws a skeleton on the canvas, or wipes the canvas when there is none. */
function draw(canvas: HTMLCanvasElement | null, skeleton: Skeleton | null) {
  const ctx = canvas?.getContext('2d')
  if (!ctx) return
  if (skeleton) drawSkeleton(ctx, skeleton)
  else ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
}

/** An angle as people read it, such as "92°". */
function formatAngle(angle: number | null): string {
  return angle === null ? 'not visible' : `${Math.round(angle)}°`
}

/** One line about the joints, for the panel under the video. */
function describe(skeleton: Skeleton | null): string {
  if (!skeleton) return 'No person found in this frame.'
  const { side, knee, hip } = sideAngles(skeleton)
  return `Near side: ${side} · knee ${formatAngle(knee)} · hip ${formatAngle(hip)}`
}

/** Saves the joints as a file with the clip's name, such as squat-01.json for squat-01.mp4. */
function saveJoints(recording: Recording) {
  downloadText(`${recording.clip.replace(/\.[^.]+$/, '')}.json`, recordingToJson(recording))
}

export default function App() {
  // The file field and the canvas on the page, and the switch that cancels a running analysis.
  const fileRef = useRef<HTMLInputElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const abortRef = useRef<AbortController | null>(null)

  // What you chose. A refresh brings it back, until you close the tab.
  const [clip, setClip] = useState<{ file: File; url: string } | null>(null)
  const [variant, setVariant] = useState(() => keptSetting('model', MODELS, 'full'))
  const [fps, setFps] = useState(() => keptSetting('fps', FRAME_RATES, 30))
  const [view, setView] = useState(() => keptSetting('view', VIEWS, 'side'))
  // Whether it's still looking for the video from before a refresh.
  const [restoring, setRestoring] = useState(true)

  // What the app knows so far. `video` is the player on the page and its file, once loaded.
  const [video, setVideo] = useState<{ player: HTMLVideoElement; file: File } | null>(null)
  const [status, setStatus] = useState<Status>({ step: 'idle' })
  // The frame the video stands still on, or null while it plays.
  const [frameIndex, setFrameIndex] = useState<number | null>(null)

  const busy = status.step === 'loading' || status.step === 'running'
  const analysis = status.step === 'done' ? status.analysis : null
  const recording = analysis?.recording

  // After a refresh, bring back the video that was chosen before it.
  useEffect(() => {
    async function restore() {
      const file = await keptVideo()
      if (file) {
        // The file field only takes a list of files, and this is how to make one.
        const list = new DataTransfer()
        list.items.add(file)
        fileRef.current!.files = list.files
        setClip({ file, url: URL.createObjectURL(file) })
      }
      setRestoring(false)
    }
    void restore()
  }, [])

  // Remember the settings for the next refresh.
  useEffect(() => keepSetting('model', variant), [variant])
  useEffect(() => keepSetting('fps', fps), [fps])
  useEffect(() => keepSetting('view', view), [view])

  // Release the previous video file when a new one is chosen.
  useEffect(() => {
    if (!clip) return
    return () => URL.revokeObjectURL(clip.url)
  }, [clip])

  /** Shows the joints found in the frame the video stopped on, once the clip is analysed. */
  function showFrame({ currentTarget: player }: SyntheticEvent<HTMLVideoElement>) {
    if (!recording || !player.paused) return
    const index = frameIndexAt(player.currentTime, recording.fps, recording.frames.length)
    draw(canvasRef.current, recording.frames[index])
    setFrameIndex(index)
  }

  /** Wipes the drawing and the angles, because they belong to a frame that has gone. */
  function clearFrame() {
    draw(canvasRef.current, null)
    setFrameIndex(null)
  }

  /** Shows another clip, or none, and forgets everything about the previous one. */
  function changeClip(file: File | null) {
    clearFrame()
    setClip(file && { file, url: URL.createObjectURL(file) })
    setVideo(null)
    setStatus({ step: 'idle' })
  }

  /** A clip was chosen: show it, and keep it for a refresh. */
  function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    changeClip(file)
    void keepVideo(file)
  }

  /** The Remove button: back to an empty page. */
  function handleRemove() {
    fileRef.current!.value = ''
    changeClip(null)
    void forgetVideo()
  }

  /** The browser has opened the video and knows its size. */
  function handleLoadedMetadata(player: HTMLVideoElement, file: File) {
    // Some browsers open a video they can't show, with a width of 0.
    if (player.videoWidth) setVideo({ player, file })
    else handleUnplayable()
  }

  /** The browser can't show this file at all. */
  function handleUnplayable() {
    const message = "This browser can't play this video. It may be HEVC: film in H.264 instead."
    setStatus({ step: 'failed', message })
  }

  /** The Analyse button: takes the whole video through the model and shows the progress. */
  async function handleAnalyse(player: HTMLVideoElement, file: File) {
    const controller = new AbortController()
    abortRef.current = controller
    setStatus({ step: 'loading' })
    clearFrame()
    try {
      const result = await analyseVideo(
        player,
        file,
        {
          variant,
          fps,
          view,
          onFrame: (done, total, skeleton) => {
            draw(canvasRef.current, skeleton)
            setStatus({ step: 'running', done, total })
          },
        },
        controller.signal,
      )
      setStatus({ step: 'done', analysis: result })
    } catch (error) {
      clearFrame()
      // Pressing Cancel ends up here too, but that isn't a problem to report.
      if (controller.signal.aborted) setStatus({ step: 'idle' })
      else setStatus({ step: 'failed', message: errorMessage(error) })
    }
  }

  // The video's size in pixels. Until it's known, keep a wide space free for it.
  const width = video?.player.videoWidth ?? 16
  const height = video?.player.videoHeight ?? 9
  const shape = width / height

  return (
    <Container component="main" maxWidth="md" sx={{ py: 2 }}>
      <Stack spacing={2}>
        <Box component="header">
          <Typography variant="h5" component="h1">
            Movement analyser
          </Typography>
          <Typography color="textSecondary">
            Analyse a whole set, then pause anywhere to see your joints in that frame.
          </Typography>
        </Box>

        <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
          <TextField
            type="file"
            fullWidth
            label="Video"
            disabled={busy || restoring}
            onChange={handleFile}
            // A file field always shows some text, so keep its label above that.
            slotProps={{
              htmlInput: { accept: 'video/*', ref: fileRef },
              inputLabel: { shrink: true },
            }}
          />
          {clip && (
            <Button color="error" disabled={busy} onClick={handleRemove}>
              Remove
            </Button>
          )}
        </Stack>

        {/* The settings: below each other on a phone, side by side on a laptop. */}
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          <ChoiceField
            label="Model"
            value={variant}
            choices={MODELS}
            disabled={busy}
            onChange={setVariant}
          />
          <ChoiceField
            label="Frames per second"
            value={fps}
            choices={FRAME_RATES}
            disabled={busy}
            onChange={setFps}
          />
          <ChoiceField
            label="Camera view"
            value={view}
            choices={VIEWS}
            disabled={busy}
            onChange={setView}
          />
        </Stack>

        {/* Start or cancel, and how far along it is. */}
        <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
          {busy && (
            <Button variant="outlined" onClick={() => abortRef.current?.abort()}>
              Cancel
            </Button>
          )}
          {!busy && (
            <Button
              variant="contained"
              disabled={!video}
              onClick={video ? () => handleAnalyse(video.player, video.file) : undefined}
            >
              Analyse
            </Button>
          )}
          {status.step === 'loading' && <Typography role="status">Loading the model…</Typography>}
          {status.step === 'running' && (
            <>
              <LinearProgress
                variant="determinate"
                value={(100 * status.done) / status.total}
                aria-label="Frames analysed"
                sx={{ flexGrow: 1 }}
              />
              <Typography>
                {status.done} of {status.total} frames
              </Typography>
            </>
          )}
        </Stack>
        {status.step === 'failed' && <Alert severity="error">{status.message}</Alert>}

        {clip ? (
          // As wide as the page, but never taller than three quarters of the screen.
          <Box
            sx={{
              position: 'relative',
              width: `min(100%, calc(75vh * ${shape}))`,
              aspectRatio: shape,
              alignSelf: 'center',
              overflow: 'hidden',
              borderRadius: 1,
              bgcolor: 'black',
            }}
          >
            <Box
              component="video"
              src={clip.url}
              controls={!busy}
              muted
              playsInline
              preload="auto"
              onLoadedMetadata={(event) => handleLoadedMetadata(event.currentTarget, clip.file)}
              onError={handleUnplayable}
              onSeeked={showFrame}
              onPause={showFrame}
              onPlay={clearFrame}
              sx={LAYER}
            />
            {/* Clicks go through the drawing, so the video's own controls still work. */}
            <Box
              component="canvas"
              ref={canvasRef}
              // The same size as the video, because that's what the joints are measured in.
              width={width}
              height={height}
              aria-hidden="true"
              // During the analysis the player stands still, so cover it while the skeleton moves.
              sx={{
                ...LAYER,
                pointerEvents: 'none',
                bgcolor: status.step === 'running' ? 'black' : undefined,
              }}
            />
          </Box>
        ) : (
          <Typography color="textSecondary">Choose a video of a set to start.</Typography>
        )}

        {/* The results: the frame the video stopped on, how long it all took, and the file to keep. */}
        {recording && frameIndex !== null && (
          <Paper component="section" variant="outlined" sx={{ p: 2 }}>
            <Typography>
              Frame {frameIndex + 1} of {recording.frames.length} ·{' '}
              {frameTime(frameIndex, recording.fps).toFixed(2)} s
            </Typography>
            <Typography>{describe(recording.frames[frameIndex])}</Typography>
          </Paper>
        )}
        {analysis && (
          <>
            <TimingPanel analysis={analysis} />
            <Button
              variant="outlined"
              onClick={() => saveJoints(analysis.recording)}
              sx={{ alignSelf: 'flex-start' }}
            >
              Save joints as JSON
            </Button>
          </>
        )}
      </Stack>
    </Container>
  )
}
