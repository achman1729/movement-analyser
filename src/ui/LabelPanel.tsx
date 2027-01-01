/**
 * Purpose: Lets you label a clip yourself: how many reps it has, how deep each one was, and
 * the angle of the knee in a few frames.
 * How it works: You pause at the bottom of a rep and press one of three buttons. Every change is kept
 * on this device straight away (storage/keptLabels.ts). It's folded away at first, because labels
 * are only needed to check the app, and not to use it.
 */
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Button,
  List,
  ListItem,
  Stack,
  Typography,
} from '@mui/material'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { DEPTHS, type Depth } from '../engine/depth'
import { angleDeg } from '../engine/geometry'
import { addKnee, addRep, labelsToJson, type ClipLabels } from '../engine/labels'
import { frameIndexAt, frameTime } from '../engine/recording'
import { keepLabels, keptLabels } from '../storage/keptLabels'
import { followVideo, jumpTo } from '../video/followVideo'
import { downloadText, jsonNameFor } from './download'
import { KneeMeasure } from './KneeMeasure'

/** The step buttons move this many frames per second. Most phones film 30 or 60. */
const STEPS_PER_SECOND = 30

/** What the page calls each level of depth. */
const depthNames = new Map(DEPTHS)

interface LabelPanelProps {
  clip: File
  player: HTMLVideoElement
  /** The place on top of the video, where you measure a frame. */
  overlay: HTMLElement
}

interface LabelRowProps {
  /** Such as "Rep 1". */
  name: string
  time: number
  value: string
  player: HTMLVideoElement
  onDelete: () => void
}

/** One label in a list. Pressing its name takes the video there. */
function LabelRow({ name, time, value, player, onDelete }: Readonly<LabelRowProps>) {
  return (
    <ListItem disableGutters divider>
      <Button onClick={() => jumpTo(player, time)}>
        {name} · {time.toFixed(2)} s
      </Button>
      <Typography sx={{ flexGrow: 1 }}>{value}</Typography>
      <Button color="error" aria-label={`Delete ${name.toLowerCase()}`} onClick={onDelete}>
        Delete
      </Button>
    </ListItem>
  )
}

/** Shows the moment on screen, with buttons to move one frame at a time. */
function FrameSteps({ player, time }: Readonly<{ player: HTMLVideoElement; time: number }>) {
  const step = (frames: number) => {
    const index = frameIndexAt(time, STEPS_PER_SECOND, Infinity)
    jumpTo(player, Math.max(0, frameTime(index + frames, STEPS_PER_SECOND)))
  }
  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
      <Button onClick={() => step(-1)}>Frame back</Button>
      <Typography>{time.toFixed(2)} s</Typography>
      <Button onClick={() => step(1)}>Frame forward</Button>
    </Stack>
  )
}

/** What you see once the panel is open. */
function LabelTools({ clip, player, overlay }: Readonly<LabelPanelProps>) {
  const [labels, setLabels] = useState(() => keptLabels(clip))
  const [time, setTime] = useState(0)
  // The moment of the frame you're measuring, or null.
  const [measuring, setMeasuring] = useState<number | null>(null)
  useEffect(() => followVideo(player, setTime), [player])

  /** Shows the new labels, and keeps them. */
  function change(changed: ClipLabels) {
    setLabels(changed)
    keepLabels(clip, changed)
  }

  /** Holds the video still, and opens the frame on top of it. */
  function startMeasuring() {
    player.pause()
    setMeasuring(time)
  }

  const { reps, knees } = labels
  const judge = (depth: Depth) => change({ ...labels, reps: addRep(reps, { time, depth }) })

  return (
    <Stack spacing={1} sx={{ alignItems: 'flex-start' }}>
      <Typography variant="body2" color="textSecondary">
        Label a clip before you analyse it, so the app&apos;s own answer can&apos;t influence you.
        Pause at the bottom of each rep, then judge it yourself. Close enough: your thigh is
        parallel to the ground. Deep enough: the top of your thigh at the hip is lower than the top
        of your knee. Too shallow: you got at least halfway down, but not close enough.
      </Typography>
      <FrameSteps player={player} time={time} />
      <Stack direction="row" spacing={1}>
        {DEPTHS.map(([depth, name]) => (
          <Button key={depth} variant="outlined" onClick={() => judge(depth)}>
            {name}
          </Button>
        ))}
      </Stack>
      <List dense disablePadding aria-label="Reps" sx={{ alignSelf: 'stretch' }}>
        {reps.map((rep, index) => (
          <LabelRow
            key={rep.time}
            name={`Rep ${index + 1}`}
            time={rep.time}
            value={depthNames.get(rep.depth)!}
            player={player}
            onDelete={() => change({ ...labels, reps: reps.filter((other) => other !== rep) })}
          />
        ))}
      </List>
      <Typography variant="body2" color="textSecondary">
        On a clear clip, also measure the knee: at the bottom, halfway up and standing.
      </Typography>
      <Button variant="outlined" onClick={startMeasuring}>
        Measure the knee
      </Button>
      {measuring !== null &&
        createPortal(
          <KneeMeasure
            player={player}
            onKeep={(points) => {
              change({ ...labels, knees: addKnee(knees, { time: measuring, ...points }) })
              setMeasuring(null)
            }}
            onCancel={() => setMeasuring(null)}
          />,
          overlay,
        )}
      <List dense disablePadding aria-label="Knees" sx={{ alignSelf: 'stretch' }}>
        {knees.map((label, index) => (
          <LabelRow
            key={label.time}
            name={`Knee ${index + 1}`}
            time={label.time}
            value={`${Math.round(angleDeg(label.hip, label.knee, label.ankle))}°`}
            player={player}
            onDelete={() => change({ ...labels, knees: knees.filter((other) => other !== label) })}
          />
        ))}
      </List>
      <Button
        variant="outlined"
        disabled={reps.length + knees.length === 0}
        onClick={() =>
          downloadText(jsonNameFor(clip.name, '.labels'), labelsToJson(clip.name, labels))
        }
      >
        Save labels as JSON
      </Button>
    </Stack>
  )
}

export function LabelPanel(props: Readonly<LabelPanelProps>) {
  return (
    <Accordion
      variant="outlined"
      disableGutters
      // Closed, it doesn't follow the video, so the replay stays smooth. It opens at once, because a
      // button that still moves is easy to miss.
      slotProps={{ transition: { unmountOnExit: true, timeout: 0 } }}
    >
      <AccordionSummary expandIcon={<span aria-hidden="true">▾</span>}>
        <Typography component="span">Label this clip</Typography>
      </AccordionSummary>
      <AccordionDetails>
        <LabelTools {...props} />
      </AccordionDetails>
    </Accordion>
  )
}
