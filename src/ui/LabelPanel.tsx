/**
 * Purpose: Lets you label a clip yourself: how many reps it has, and which were deep enough.
 * How it works: You pause at the bottom of a rep and press one of two buttons. Every change is kept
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
import { addRep, labelsToJson, type ClipLabels } from '../engine/labels'
import { frameIndexAt, frameTime } from '../engine/recording'
import { keepLabels, keptLabels } from '../storage/keptLabels'
import { followVideo, jumpTo } from '../video/followVideo'
import { downloadText, jsonNameFor } from './download'

/** The step buttons move this many frames per second. Most phones film 30 or 60. */
const STEPS_PER_SECOND = 30

interface LabelPanelProps {
  clip: File
  player: HTMLVideoElement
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
function LabelTools({ clip, player }: Readonly<LabelPanelProps>) {
  const [labels, setLabels] = useState(() => keptLabels(clip))
  const [time, setTime] = useState(0)
  useEffect(() => followVideo(player, setTime), [player])

  /** Shows the new labels, and keeps them. */
  function change(changed: ClipLabels) {
    setLabels(changed)
    keepLabels(clip, changed)
  }

  const { reps } = labels
  const judge = (deep: boolean) => change({ reps: addRep(reps, { time, deep }) })

  return (
    <Stack spacing={1} sx={{ alignItems: 'flex-start' }}>
      <Typography variant="body2" color="textSecondary">
        Pause at the bottom of each rep, then judge it yourself. Deep enough means that the hip is
        as low as the knee, or lower.
      </Typography>
      <FrameSteps player={player} time={time} />
      <Stack direction="row" spacing={1}>
        <Button variant="outlined" onClick={() => judge(true)}>
          Deep enough
        </Button>
        <Button variant="outlined" onClick={() => judge(false)}>
          Too shallow
        </Button>
      </Stack>
      <List dense disablePadding aria-label="Reps" sx={{ alignSelf: 'stretch' }}>
        {reps.map((rep, index) => (
          <ListItem key={rep.time} disableGutters divider>
            <Button onClick={() => jumpTo(player, rep.time)}>
              Rep {index + 1} · {rep.time.toFixed(2)} s
            </Button>
            <Typography sx={{ flexGrow: 1 }}>{rep.deep ? 'Deep enough' : 'Too shallow'}</Typography>
            <Button
              color="error"
              aria-label={`Delete rep ${index + 1}`}
              onClick={() => change({ reps: reps.filter((other) => other !== rep) })}
            >
              Delete
            </Button>
          </ListItem>
        ))}
      </List>
      <Button
        variant="outlined"
        disabled={reps.length === 0}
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
      // Closed, it doesn't follow the video, so the replay stays smooth.
      slotProps={{ transition: { unmountOnExit: true } }}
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
