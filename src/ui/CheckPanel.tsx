/**
 * Purpose: The card that sums up the set and shows what to look at: each check that found something,
 * with the reps it's about.
 * How it works: Pressing a rep takes the video to the moment the check is about. The checks are in
 * engine/checkReps.ts. The app can't see whether there is a bar, so you tell it, and it remembers
 * that for the next refresh.
 */
import {
  Button,
  Checkbox,
  Chip,
  FormControlLabel,
  List,
  ListItem,
  ListItemText,
  Paper,
  Stack,
  Typography,
} from '@mui/material'
import { memo, useEffect, useMemo, useState } from 'react'
import { CHECK_NAMES, checkReps } from '../engine/checkReps'
import type { RepMeasures } from '../engine/measureReps'
import { frameTime } from '../engine/recording'
import { keepSetting, keptSetting } from '../storage/setting'
import { jumpTo, type Player } from '../video/followVideo'
import { CHECK_TEXTS, describeFlags, describeSet } from './describeSet'

interface CheckPanelProps {
  /** The reps of the set, at least one. */
  reps: RepMeasures[]
  /** The highest angle of the thigh that is deep enough for you. */
  depthLimit: number
  /** Whether the bar was followed in the video, so there surely is one. */
  tracked: boolean
  fps: number
  player: Player
}

const BAR: ['yes' | 'no', string][] = [
  ['yes', 'Bar on my back'],
  ['no', 'No bar'],
]

// The video shows up to 60 pictures a second, and this card stays the same for all of them.
export const CheckPanel = memo(function CheckPanel({
  reps,
  depthLimit,
  tracked,
  fps,
  player,
}: Readonly<CheckPanelProps>) {
  const [bar, setBar] = useState(() => keptSetting('bar', BAR, 'no'))
  useEffect(() => keepSetting('bar', bar), [bar])
  const hasBar = tracked || bar === 'yes'
  const flags = useMemo(() => checkReps(reps, { depthLimit, hasBar }), [reps, depthLimit, hasBar])

  return (
    <Paper component="section" aria-label="Form checks" variant="outlined" sx={{ p: 2 }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        <Typography variant="h6" component="h2">
          Form checks
        </Typography>
        <Chip label="Trial" size="small" color="warning" variant="outlined" />
      </Stack>
      <Typography>{describeSet(reps)}</Typography>
      <Typography variant="body2" color="textSecondary">
        The limits still have to be tested on more videos, so a check can be wrong.
      </Typography>
      <FormControlLabel
        control={
          <Checkbox
            checked={hasBar}
            disabled={tracked}
            onChange={(event) => setBar(event.target.checked ? 'yes' : 'no')}
          />
        }
        label="Bar on my back (also checks bar drift)"
      />
      <Typography>{describeFlags(flags.length)}</Typography>
      <List dense disablePadding aria-label="What to look at">
        {CHECK_NAMES.map((check) => {
          const found = flags.filter((flag) => flag.check === check)
          if (found.length === 0) return null
          const [name, meaning] = CHECK_TEXTS[check]
          return (
            <ListItem key={check} disableGutters sx={{ display: 'block' }}>
              <ListItemText primary={name} secondary={meaning} />
              {found.map(({ rep, frame }) => (
                <Button
                  key={rep}
                  size="small"
                  aria-label={`${name} in rep ${rep + 1}`}
                  onClick={() => jumpTo(player, frameTime(frame, fps))}
                >
                  Rep {rep + 1}
                </Button>
              ))}
            </ListItem>
          )
        })}
      </List>
    </Paper>
  )
})
