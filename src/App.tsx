/**
 * Purpose: The whole page: choose a clip, pause it, and see your joints drawn on that frame.
 * How it works: The pose model loads once, when the page opens. Each time the video stops on a
 * frame, that frame goes through the model, and the skeleton is drawn on a canvas that lies exactly
 * over the video. Material UI's components do the styling, with the theme
 * in ui/theme.ts.
 */
import type { PoseLandmarker } from '@mediapipe/tasks-vision'
import { Alert, Box, Container, Paper, Stack, TextField, Typography } from '@mui/material'
import { type ChangeEvent, useCallback, useEffect, useRef, useState } from 'react'
import { sideAngles } from './engine/angles'
import type { Skeleton } from './engine/types'
import { type Delegate, loadPoseLandmarker } from './pose/landmarker'
import { fromMediaPipe } from './pose/mapping'
import { drawSkeleton } from './ui/drawSkeleton'

/** Whether the pose model is ready to use. */
type Model =
  { step: 'loading' } | { step: 'ready'; delegate: Delegate } | { step: 'failed'; message: string }

/** What the model found in the frame on screen. */
interface FrameResult {
  /** Where the frame sits in the video, in seconds. */
  time: number
  /** How long the model took, in milliseconds. */
  ms: number
  /** The joints, or null when nobody was found. */
  skeleton: Skeleton | null
}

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
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const landmarkerRef = useRef<PoseLandmarker | null>(null)

  const [model, setModel] = useState<Model>({ step: 'loading' })
  const [videoUrl, setVideoUrl] = useState<string | null>(null)
  // The video's width divided by its height. Until it's known, keep a wide space free.
  const [shape, setShape] = useState(16 / 9)
  const [unplayable, setUnplayable] = useState(false)
  const [result, setResult] = useState<FrameResult | null>(null)

  /** Finds the joints in the frame on screen, if the video is standing still. */
  const analyseFrame = useCallback(() => {
    const video = videoRef.current
    const landmarker = landmarkerRef.current
    // Below HAVE_CURRENT_DATA the browser has no picture to give yet.
    if (!video?.paused || !landmarker || video.readyState < video.HAVE_CURRENT_DATA) return
    const start = performance.now()
    // The model returns a list of people. It looks for one, so take the first.
    const landmarks = landmarker.detect(video).landmarks[0]
    const ms = performance.now() - start
    const skeleton = landmarks
      ? fromMediaPipe(landmarks, video.videoWidth, video.videoHeight)
      : null
    draw(canvasRef.current, skeleton)
    setResult({ time: video.currentTime, ms, skeleton })
  }, [])

  // Load the model when the page opens, and give its memory back when the page goes away.
  useEffect(() => {
    let closed = false
    loadPoseLandmarker('full').then(
      ({ landmarker, delegate }) => {
        if (closed) {
          landmarker.close()
          return
        }
        landmarkerRef.current = landmarker
        setModel({ step: 'ready', delegate })
        // A clip may already be waiting on its first frame.
        analyseFrame()
      },
      (error: unknown) => {
        if (closed) return
        setModel({
          step: 'failed',
          message: error instanceof Error ? error.message : String(error),
        })
      },
    )
    return () => {
      closed = true
      landmarkerRef.current?.close()
      landmarkerRef.current = null
    }
  }, [analyseFrame])

  // Release the previous video file when a new one is chosen.
  useEffect(() => {
    if (!videoUrl) return
    return () => URL.revokeObjectURL(videoUrl)
  }, [videoUrl])

  /** Wipes the drawing and the result, because they belong to a frame that has gone. */
  function clearResult() {
    draw(canvasRef.current, null)
    setResult(null)
  }

  /** A clip was chosen: show it, and forget everything about the previous one. */
  function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    clearResult()
    setUnplayable(false)
    setVideoUrl(URL.createObjectURL(file))
  }

  /** The browser has opened the video and knows its size, so the canvas can take the same size. */
  function handleLoadedMetadata() {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas) return
    // Some browsers open a video they can't show, with a width of 0.
    if (!video.videoWidth) {
      setUnplayable(true)
      return
    }
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    setShape(video.videoWidth / video.videoHeight)
  }

  return (
    <Container component="main" maxWidth="md" sx={{ py: 2 }}>
      <Stack spacing={2}>
        <Box component="header">
          <Typography variant="h5" component="h1">
            Movement analyser
          </Typography>
          <Typography color="textSecondary">
            Pause the video anywhere, and the app draws your joints on that frame.
          </Typography>
        </Box>

        <TextField
          type="file"
          fullWidth
          label="Video"
          onChange={handleFile}
          // A file field always shows some text, so keep its label above that.
          slotProps={{ htmlInput: { accept: 'video/*' }, inputLabel: { shrink: true } }}
        />

        {model.step === 'loading' && <Typography role="status">Loading the model…</Typography>}
        {model.step === 'failed' && <Alert severity="error">{model.message}</Alert>}
        {unplayable && (
          <Alert severity="error">
            This browser can&apos;t play this video. It may be HEVC: film in H.264 instead.
          </Alert>
        )}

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
              controls
              muted
              playsInline
              preload="auto"
              onLoadedMetadata={handleLoadedMetadata}
              onError={() => setUnplayable(true)}
              onLoadedData={analyseFrame}
              onSeeked={analyseFrame}
              onPause={analyseFrame}
              onPlay={clearResult}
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

        {result && model.step === 'ready' && (
          <Paper component="section" variant="outlined" sx={{ p: 2 }}>
            <Typography>
              Frame at {result.time.toFixed(2)} s · the model took {Math.round(result.ms)} ms on the{' '}
              {model.delegate}
            </Typography>
            <Typography>{describe(result.skeleton)}</Typography>
          </Paper>
        )}
      </Stack>
    </Container>
  )
}
