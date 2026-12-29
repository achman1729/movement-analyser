/**
 * Purpose: The whole page: choose a clip, pause it, and see what the model finds in that frame.
 * How it works: The pose model loads once, when the page opens. Each time the video stops on a
 * frame, that frame goes through the model. Material UI's components do the styling, with the theme
 * in ui/theme.ts.
 */
import type { PoseLandmarker } from '@mediapipe/tasks-vision'
import { Alert, Box, Container, Paper, Stack, TextField, Typography } from '@mui/material'
import { type ChangeEvent, useCallback, useEffect, useRef, useState } from 'react'
import { sideAngles } from './engine/angles'
import type { Skeleton } from './engine/types'
import { type Delegate, loadPoseLandmarker } from './pose/landmarker'
import { fromMediaPipe } from './pose/mapping'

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
  const landmarkerRef = useRef<PoseLandmarker | null>(null)

  const [model, setModel] = useState<Model>({ step: 'loading' })
  const [videoUrl, setVideoUrl] = useState<string | null>(null)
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

  /** A clip was chosen: show it, and forget everything about the previous one. */
  function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    setResult(null)
    setUnplayable(false)
    setVideoUrl(URL.createObjectURL(file))
  }

  /** Some browsers open a video they can't show, with a width of 0. */
  function handleLoadedMetadata() {
    if (!videoRef.current?.videoWidth) setUnplayable(true)
  }

  return (
    <Container component="main" maxWidth="md" sx={{ py: 2 }}>
      <Stack spacing={2}>
        <Box component="header">
          <Typography variant="h5" component="h1">
            Movement analyser
          </Typography>
          <Typography color="textSecondary">
            Pause the video anywhere, and the app finds your joints in that frame.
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
            // While the video plays, the last result belongs to a frame that has gone.
            onPlay={() => setResult(null)}
            // As wide as the page, but never taller than three quarters of the screen.
            sx={{ width: '100%', maxHeight: '75vh', borderRadius: 1, bgcolor: 'black' }}
          />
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
