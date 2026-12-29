/**
 * Purpose: The whole page: choose a clip, analyse it, then pause anywhere to see your joints.
 * How it works: `status` says what the app is doing, and the page shows whatever fits that. Analyse
 * takes every frame through the model (video/analyseVideo.ts). After that, each time the video stops
 * on a frame, the joints found there are drawn on a canvas that lies exactly over the video.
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
import { type ChangeEvent, useEffect, useRef, useState } from 'react'
import { sideAngles } from './engine/angles'
import { frameIndexAt, frameTime, type Recording } from './engine/recording'
import type { Skeleton } from './engine/types'
import { ChoiceField } from './ui/ChoiceField'
import { drawSkeleton } from './ui/drawSkeleton'
import { analyseVideo } from './video/analyseVideo'

// The choices in the drop-down list: the value the app uses, then the text people see.
const FRAME_RATES: [number, string][] = [
  [30, '30'],
  [60, '60'],
]

/** What the app is doing with the chosen video. Each step carries only the details it needs. */
type Status =
  | { step: 'idle' }
  | { step: 'loading' }
  | { step: 'running'; done: number; total: number }
  | { step: 'done'; recording: Recording }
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

export default function App() {
  // The video and canvas on the page, and the switch that cancels a running analysis.
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const abortRef = useRef<AbortController | null>(null)

  // What you chose.
  const [videoUrl, setVideoUrl] = useState<string | null>(null)
  const [fps, setFps] = useState(30)

  // What the app knows so far. `aspect` is the video's width divided by its height, once it's loaded.
  const [aspect, setAspect] = useState<number | null>(null)
  const [status, setStatus] = useState<Status>({ step: 'idle' })
  // The frame the video stands still on, or null while it plays.
  const [frameIndex, setFrameIndex] = useState<number | null>(null)

  const busy = status.step === 'loading' || status.step === 'running'
  const recording = status.step === 'done' ? status.recording : null

  // Release the previous video file when a new one is chosen.
  useEffect(() => {
    if (!videoUrl) return
    return () => URL.revokeObjectURL(videoUrl)
  }, [videoUrl])

  /** Shows the joints found in the frame the video stopped on, once the clip is analysed. */
  function showFrame() {
    const video = videoRef.current
    if (!recording || !video?.paused) return
    const index = frameIndexAt(video.currentTime, recording.fps, recording.frames.length)
    draw(canvasRef.current, recording.frames[index])
    setFrameIndex(index)
  }

  /** Wipes the drawing and the angles, because they belong to a frame that has gone. */
  function clearFrame() {
    draw(canvasRef.current, null)
    setFrameIndex(null)
  }

  /** A clip was chosen: show it, and forget everything about the previous one. */
  function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    clearFrame()
    setVideoUrl(URL.createObjectURL(file))
    setAspect(null)
    setStatus({ step: 'idle' })
  }

  /** The browser has opened the video and knows its size, so the canvas can take the same size. */
  function handleLoadedMetadata() {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas) return
    // Some browsers open a video they can't show, with a width of 0.
    if (!video.videoWidth) {
      handleUnplayable()
      return
    }
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    setAspect(video.videoWidth / video.videoHeight)
  }

  /** The browser can't show this file at all. */
  function handleUnplayable() {
    const message = "This browser can't play this video. It may be HEVC: film in H.264 instead."
    setStatus({ step: 'failed', message })
  }

  /** The Analyse button: takes the whole video through the model and shows the progress. */
  async function handleAnalyse() {
    const video = videoRef.current
    if (!video) return
    const controller = new AbortController()
    abortRef.current = controller
    setStatus({ step: 'loading' })
    clearFrame()
    try {
      const result = await analyseVideo(
        video,
        {
          variant: 'full',
          fps,
          onFrame: (done, total, skeleton) => {
            draw(canvasRef.current, skeleton)
            setStatus({ step: 'running', done, total })
          },
        },
        controller.signal,
      )
      setStatus({ step: 'done', recording: result })
    } catch (error) {
      clearFrame()
      // Pressing Cancel ends up here too, but that isn't a problem to report.
      if (controller.signal.aborted) setStatus({ step: 'idle' })
      else {
        const message = error instanceof Error ? error.message : String(error)
        setStatus({ step: 'failed', message })
      }
    }
  }

  // Until the video's shape is known, keep a wide space free for it.
  const shape = aspect ?? 16 / 9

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

        <TextField
          type="file"
          fullWidth
          label="Video"
          disabled={busy}
          onChange={handleFile}
          // A file field always shows some text, so keep its label above that.
          slotProps={{ htmlInput: { accept: 'video/*' }, inputLabel: { shrink: true } }}
        />

        <ChoiceField
          label="Frames per second"
          value={fps}
          choices={FRAME_RATES}
          disabled={busy}
          onChange={setFps}
        />

        {/* Start or cancel, and how far along it is. */}
        <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
          {busy ? (
            <Button variant="outlined" onClick={() => abortRef.current?.abort()}>
              Cancel
            </Button>
          ) : (
            <Button variant="contained" onClick={handleAnalyse} disabled={!aspect}>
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

        {videoUrl ? (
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
              ref={videoRef}
              src={videoUrl}
              controls={!busy}
              muted
              playsInline
              preload="auto"
              onLoadedMetadata={handleLoadedMetadata}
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
              aria-hidden="true"
              sx={{ ...LAYER, pointerEvents: 'none' }}
            />
          </Box>
        ) : (
          <Typography color="textSecondary">Choose a side-view video of a set to start.</Typography>
        )}

        {recording && (
          <Paper component="section" variant="outlined" sx={{ p: 2 }}>
            <Typography>
              Person found in {recording.frames.filter((skeleton) => skeleton !== null).length} of{' '}
              {recording.frames.length} frames.
            </Typography>
            {frameIndex !== null && (
              <>
                <Typography>
                  Frame {frameIndex + 1} of {recording.frames.length} ·{' '}
                  {frameTime(frameIndex, recording.fps).toFixed(2)} s
                </Typography>
                <Typography>{describe(recording.frames[frameIndex])}</Typography>
              </>
            )}
          </Paper>
        )}
      </Stack>
    </Container>
  )
}
