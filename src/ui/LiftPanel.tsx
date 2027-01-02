/**
 * Purpose: The card that answers "was it deep enough?" by the rule of powerlifting, for a new set or
 * an old video, and saves a picture of the answer.
 * How it works: engine/judgeLifts.ts judges every rep. The picture is the lowest frame with the
 * skeleton, a level line through the knee and the verdict (ui/drawLift.ts).
 */
import { Button, Chip, List, ListItem, ListItemText, Paper, Stack, Typography } from '@mui/material'
import { memo, useMemo } from 'react'
import type { SetAngles } from '../engine/angles'
import { deepestLift, judgeLifts, VERDICTS, type Lift } from '../engine/judgeLifts'
import type { RepMeasures } from '../engine/measureReps'
import { frameTime, type Recording } from '../engine/recording'
import { jumpTo, type Player } from '../video/followVideo'
import { createFrameReader } from '../video/readFrame'
import { describeThigh, explainLifts, nameLift, VERDICT_TEXTS } from './describeLift'
import { downloadFile, nameFor } from './download'
import { drawLift } from './drawLift'

interface LiftPanelProps {
  recording: Recording
  set: SetAngles
  reps: RepMeasures[]
  player: Player
}

export const LiftPanel = memo(function LiftPanel({
  recording,
  set,
  reps,
  player,
}: Readonly<LiftPanelProps>) {
  const { clip, fps, width, height, frames } = recording
  const lifts = useMemo(() => judgeLifts(set, reps), [set, reps])

  const explanation = explainLifts(reps.length, lifts.length)

  /** Saves the picture of one squat. */
  async function handleSave(lift: Lift) {
    const time = frameTime(lift.frame, fps)
    // A past set has no video, so its picture gets a black background.
    const isVideo = player instanceof HTMLVideoElement
    const picture = isVideo ? (await createFrameReader(player)(time)).bitmap : null
    jumpTo(player, time)
    const canvas = Object.assign(document.createElement('canvas'), { width, height })
    const knee = set.joints[lift.frame]![`${set.side}Knee` as const]
    drawLift(canvas.getContext('2d')!, picture, frames[lift.frame], knee, [
      VERDICT_TEXTS[lift.verdict][0],
      describeThigh(lift),
    ])
    picture?.close()
    canvas.toBlob((blob) => downloadFile(nameFor(clip, '-depth.jpg'), blob!), 'image/jpeg', 0.9)
  }

  return (
    <Paper component="section" aria-label="Was it deep enough?" variant="outlined" sx={{ p: 2 }}>
      <Stack spacing={1} sx={{ alignItems: 'flex-start' }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <Typography variant="h6" component="h2">
            Was it deep enough?
          </Typography>
          <Chip label="Trial" size="small" color="warning" variant="outlined" />
        </Stack>
        <Typography variant="body2" color="textSecondary">
          By the rule of powerlifting competitions, which not every body can or has to reach. You
          can also try old videos, and clips that people send you.
        </Typography>
        {explanation && <Typography>{explanation}</Typography>}
        <List dense disablePadding>
          {VERDICTS.map((verdict) => {
            const same = lifts.filter((lift) => lift.verdict === verdict)
            if (same.length === 0) return null
            const [title, meaning] = VERDICT_TEXTS[verdict]
            return (
              <ListItem key={verdict} disableGutters sx={{ display: 'block' }}>
                <ListItemText primary={title} secondary={meaning} />
                {same.map((lift) => (
                  <Button
                    key={lift.frame}
                    size="small"
                    aria-label={`${title}: ${nameLift(lift)}`}
                    onClick={() => jumpTo(player, frameTime(lift.frame, fps))}
                  >
                    {nameLift(lift)}
                  </Button>
                ))}
              </ListItem>
            )
          })}
        </List>
        {lifts.length > 0 && (
          <Button variant="outlined" onClick={() => handleSave(deepestLift(lifts))}>
            Save a picture of the deepest one
          </Button>
        )}
      </Stack>
    </Paper>
  )
})
