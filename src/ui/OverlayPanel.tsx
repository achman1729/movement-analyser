/**
 * Purpose: The card that lays the first rep over the last one, to show what changes as you tire.
 * How it works: The slider moves both figures together, and they reach the bottom at the same time
 * (engine/overlayReps.ts). Below it is what differs between the two reps, in words and numbers.
 */
import { Box, Chip, Paper, Slider, Stack, Typography } from '@mui/material'
import { memo, useMemo, useState } from 'react'
import type { SetAngles } from '../engine/angles'
import { compareReps } from '../engine/compareReps'
import type { RepMeasures } from '../engine/measureReps'
import { boxAround, figureAt, frameAt } from '../engine/overlayReps'
import { ChangeTable } from './ChangeTable'

/** Blue and orange, which stay apart for people who are colour blind. */
const COLORS = ['#257de0', '#f47230']

const STOPS = [
  { value: 0, label: 'Standing' },
  { value: 50, label: 'Bottom' },
  { value: 100, label: 'Standing' },
]

interface OverlayPanelProps {
  set: SetAngles
  /** At least two reps. */
  reps: RepMeasures[]
}

export const OverlayPanel = memo(function OverlayPanel({ set, reps }: Readonly<OverlayPanelProps>) {
  // It opens at the bottom, where the difference matters most.
  const [percent, setPercent] = useState(50)
  const pair = useMemo(() => [reps[0], reps[reps.length - 1]], [reps])
  const box = useMemo(() => boxAround(set, pair), [set, pair])
  const changes = useMemo(() => compareReps([pair[0]], [pair[1]]), [pair])
  const names = ['Rep 1', `Rep ${reps.length}`]

  return (
    <Paper component="section" aria-label="First and last rep" variant="outlined" sx={{ p: 2 }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        <Typography variant="h6" component="h2">
          First and last rep
        </Typography>
        <Chip label="Trial" size="small" color="warning" variant="outlined" />
      </Stack>
      <Stack direction="row" spacing={2}>
        {names.map((name, index) => (
          <Stack key={name} direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <Box sx={{ width: 20, height: 4, borderRadius: 1, bgcolor: COLORS[index] }} />
            <Typography variant="body2">{name}</Typography>
          </Stack>
        ))}
      </Stack>
      <Box
        component="svg"
        role="img"
        aria-label={`${names.join(' and ')} on top of each other`}
        viewBox={`${box.left} ${box.top} ${box.width} ${box.height}`}
        sx={{ display: 'block', width: '100%', maxHeight: '50vh', my: 1 }}
      >
        {pair.map((rep, index) => (
          <path
            key={names[index]}
            d={figureAt(set, frameAt(rep, percent / 100))
              .map(([from, to]) => `M${from.x} ${from.y}L${to.x} ${to.y}`)
              .join('')}
            stroke={COLORS[index]}
            strokeWidth={box.height / 70}
            strokeLinecap="round"
            fill="none"
            opacity={0.85}
          />
        ))}
      </Box>
      {/* Room at the sides, or the first and the last word would stick out. */}
      <Box sx={{ px: 4 }}>
        <Slider
          aria-label="Moment in the rep"
          size="small"
          value={percent}
          marks={STOPS}
          track={false}
          getAriaValueText={(value) => `${value}% of the rep`}
          onChange={(_event, value) => setPercent(value)}
        />
      </Box>
      <ChangeTable changes={changes} before={names[0]} after={names[1]} />
    </Paper>
  )
})
