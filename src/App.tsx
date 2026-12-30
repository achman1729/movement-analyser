/**
 * Purpose: The whole page: choose a clip, analyse it, then replay it with the skeleton on top.
 * How it works: `status` says what the app is doing, and the page shows whatever fits that. Analyse
 * takes every frame through the model (video/analyseVideo.ts). After that, the skeleton follows the
 * video (ui/FramePanel.tsx), on a canvas that lies exactly over it. The joints of the whole set can
 * be saved as a file, and so can the logs. Material UI's components do the styling, with the theme in ui/theme.ts.
 */
import {
  Alert,
  Box,
  Button,
  Container,
  LinearProgress,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { type ChangeEvent, useEffect, useMemo, useRef, useState } from 'react'
import { recordingToJson, type CameraView, type Recording } from './engine/recording'
import { errorMessage } from './errorMessage'
import { log } from './log/log'
import { logFileName, logsToText } from './log/logFile'
import { keptEntries, type Details } from './log/logStore'
import type { ModelVariant } from './pose/messages'
import { forgetVideo, keepVideo, keptVideo } from './storage/keptVideo'
import { keepSetting, keptSetting } from './storage/setting'
import { ChoiceField } from './ui/ChoiceField'
import { downloadText } from './ui/download'
import { showSkeleton } from './ui/drawSkeleton'
import { FramePanel } from './ui/FramePanel'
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

/** Saves the joints as a file with the clip's name, such as squat-01.json for squat-01.mp4. */
function saveJoints(recording: Recording) {
  downloadText(`${recording.clip.replace(/\.[^.]+$/, '')}.json`, recordingToJson(recording))
  log.info('joints saved')
}

/** Saves the logs of the past week as a file, to load into OpenSearch. */
async function saveLogs() {
  downloadText(logFileName(new Date()), logsToText(await keptEntries()))
}

/** What the logs may know about a video: never its name, because that can be personal. */
const aboutFile = (file: File): Details => ({ type: file.type, bytes: file.size })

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

  const busy = status.step === 'loading' || status.step === 'running'
  const analysis = status.step === 'done' ? status.analysis : null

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
        log.info('video restored', aboutFile(file))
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

  /** Shows another clip, or none, and forgets everything about the previous one. */
  function changeClip(file: File | null) {
    showSkeleton(canvasRef.current, null)
    setClip(file && { file, url: URL.createObjectURL(file) })
    setVideo(null)
    setStatus({ step: 'idle' })
  }

  /** A clip was chosen: show it, and keep it for a refresh. */
  function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    changeClip(file)
    log.info('video chosen', aboutFile(file))
    void keepVideo(file)
  }

  /** The Remove button: back to an empty page. */
  function handleRemove() {
    fileRef.current!.value = ''
    changeClip(null)
    log.info('video removed')
    void forgetVideo()
  }

  /** The browser has opened the video and knows its size. */
  function handleLoadedMetadata(player: HTMLVideoElement, file: File) {
    // Some browsers open a video they can't show, with a width of 0.
    if (!player.videoWidth) {
      handleUnplayable(player, file)
      return
    }
    setVideo({ player, file })
    const { videoWidth: width, videoHeight: height, duration: seconds } = player
    log.info('video opened', { width, height, seconds })
  }

  /** The browser can't show this file at all. */
  function handleUnplayable(player: HTMLVideoElement, file: File) {
    const message = "This browser can't play this video. It may be HEVC: film in H.264 instead."
    setStatus({ step: 'failed', message })
    // The browser's own explanation, if it has one.
    log.error('video refused', player.error?.message ?? 'no picture', aboutFile(file))
  }

  /** The Analyse button: takes the whole video through the model and shows the progress. */
  async function handleAnalyse(player: HTMLVideoElement, file: File) {
    const controller = new AbortController()
    abortRef.current = controller
    setStatus({ step: 'loading' })
    const choices = { model: variant, fps, view }
    log.info('analysis started', choices)
    showSkeleton(canvasRef.current, null)
    try {
      const result = await analyseVideo(
        player,
        file,
        {
          variant,
          fps,
          view,
          onFrame: (done, total, skeleton) => {
            showSkeleton(canvasRef.current, skeleton)
            setStatus({ step: 'running', done, total })
          },
        },
        controller.signal,
      )
      setStatus({ step: 'done', analysis: result })
    } catch (error) {
      showSkeleton(canvasRef.current, null)
      // Pressing Cancel ends up here too, but that isn't a problem to report.
      if (controller.signal.aborted) {
        setStatus({ step: 'idle' })
        log.info('analysis cancelled', choices)
      } else {
        setStatus({ step: 'failed', message: errorMessage(error) })
        log.error('analysis failed', error, choices)
      }
    }
  }

  // The settings: below each other on a phone, side by side on a laptop. The progress bar moves many
  // times a second, so keep these as they are until one of them changes.
  const settings = useMemo(
    () => (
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
    ),
    [variant, fps, view, busy],
  )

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
            Analyse a whole set, then replay it with the skeleton on every frame.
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

        {settings}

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
              onError={(event) => handleUnplayable(event.currentTarget, clip.file)}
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

        {/* The results: the frame on screen, how long it all took, and the file to keep. */}
        {analysis && video && (
          <FramePanel recording={analysis.recording} player={video.player} canvasRef={canvasRef} />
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

        <Button size="small" onClick={saveLogs} sx={{ alignSelf: 'flex-start' }}>
          Save logs
        </Button>
      </Stack>
    </Container>
  )
}
