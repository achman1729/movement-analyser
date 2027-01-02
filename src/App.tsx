/**
 * Purpose: The whole page: choose a clip, analyse it, then replay it with the skeleton on top.
 * How it works: `status` says what the app is doing, and the page shows whatever fits that. Analyse
 * takes every frame through the model (video/analyseVideo.ts). After that, the skeleton follows the
 * video (ui/FramePanel.tsx), on a canvas that lies exactly over it. The joints of the whole set can
 * be saved as a file. Material UI's components do the styling, with the theme in ui/theme.ts.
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
import { recordingToJson, type Bar, type CameraView, type Recording } from './engine/recording'
import { errorMessage } from './errorMessage'
import type { ModelVariant } from './pose/messages'
import { forgetVideo, keepVideo, keptVideo } from './storage/keptVideo'
import { deleteSet, keepSet, openSet, replaceSet, type PastSet } from './storage/pastSets'
import { keepSetting, keptSetting } from './storage/setting'
import { ChoiceField } from './ui/ChoiceField'
import { describeKept } from './ui/describePastSet'
import { downloadText, nameFor } from './ui/download'
import { showSkeleton } from './ui/drawSkeleton'
import { FramePanel } from './ui/FramePanel'
import { GuidePanel } from './ui/GuidePanel'
import { LabelPanel } from './ui/LabelPanel'
import { OpenedSet } from './ui/OpenedSet'
import { PastSets } from './ui/PastSets'
import { LAYER } from './ui/theme'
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

/** Saves the joints as a file with the clip's name. */
function saveJoints(recording: Recording) {
  downloadText(nameFor(recording.clip, '.json'), recordingToJson(recording))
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
  // A set from before that you opened, and the key it's stored under.
  const [past, setPast] = useState<{ key: PastSet; recording: Recording } | null>(null)
  // What the last analysis is stored under, or null if the browser couldn't store it.
  const [savedAs, setSavedAs] = useState<PastSet | null>(null)
  // A place on top of the video, where the labels panel can let you measure a frame.
  const [overlay, setOverlay] = useState<HTMLDivElement | null>(null)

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
    setPast(null)
    setStatus({ step: 'idle' })
  }

  /** Opens a set from before. Nothing happens if another tab just deleted it. */
  async function handleOpen(key: PastSet) {
    const recording = await openSet(key)
    setPast(recording && { key, recording })
  }

  /** Deletes the open set, and goes back to the list. */
  async function handleDelete(key: PastSet) {
    await deleteSet(key)
    setPast(null)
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
      setSavedAs(await keepSet(result.recording))
      setStatus({ step: 'done', analysis: result })
    } catch (error) {
      showSkeleton(canvasRef.current, null)
      // Pressing Cancel ends up here too, but that isn't a problem to report.
      if (controller.signal.aborted) setStatus({ step: 'idle' })
      else setStatus({ step: 'failed', message: errorMessage(error) })
    }
  }

  // What the card about the bar needs. Following the bar adds its path to the recording.
  const filmed = useMemo(() => {
    if (!analysis || !video || !overlay) return null
    return {
      video: video.player,
      file: video.file,
      overlay,
      onBar: (bar: Bar) => {
        const recording = { ...analysis.recording, bar }
        setStatus({ step: 'done', analysis: { ...analysis, recording } })
        void replaceSet(savedAs, recording)
      },
    }
  }, [analysis, video, overlay, savedAs])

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

        {clip && (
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
            <Box ref={setOverlay} sx={{ ...LAYER, pointerEvents: 'none' }} />
          </Box>
        )}

        {/* Without a video: a set from before, or the list of them and how to film a new one. It waits
            until it's sure there is no video from before a refresh. */}
        {!clip && !restoring && past && (
          <OpenedSet
            recording={past.recording}
            savedAs={past.key}
            onClose={() => setPast(null)}
            onDelete={() => handleDelete(past.key)}
          />
        )}
        {!clip && !restoring && !past && (
          <>
            <Typography color="textSecondary">Choose a video of a set to start.</Typography>
            <PastSets onOpen={handleOpen} />
            <GuidePanel />
          </>
        )}

        {/* Each clip gets a panel of its own, with its own labels. */}
        {video && !busy && overlay && (
          <LabelPanel key={clip?.url} clip={video.file} player={video.player} overlay={overlay} />
        )}

        {/* The results: the frame on screen, how long it all took, and the file to keep. */}
        {analysis && video && (
          <FramePanel
            recording={analysis.recording}
            savedAs={savedAs}
            player={video.player}
            filmed={filmed}
            canvasRef={canvasRef}
          />
        )}
        {analysis && (
          <>
            <TimingPanel analysis={analysis} />
            <Typography variant="body2" color="textSecondary">
              {describeKept(savedAs !== null)}
            </Typography>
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
