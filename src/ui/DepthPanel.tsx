/**
 * Purpose: The card where you say how deep your squats should be: by your own mobility, or a goal you
 * choose yourself.
 * How it works: The mobility check is a normal video of a few slow squats. Pressing the button makes
 * the squats in it your own depth (engine/mobility.ts), which stays on this device.
 */
import { Button, Paper, Stack, Typography } from '@mui/material'
import { memo } from 'react'
import { DEPTH_GOALS, DEPTH_TARGETS, type DepthTarget } from '../engine/depth'
import type { Mobility } from '../engine/mobility'
import { ChoiceField } from './ChoiceField'
import { adviseMobility, describeMobility } from './describeMobility'

interface DepthPanelProps {
  target: DepthTarget
  onTarget: (target: DepthTarget) => void
  /** The mobility check you did before. */
  mobility: Mobility | null
  /** What this video would give as a mobility check, or null without squats. */
  found: Mobility | null
  onMobility: (mobility: Mobility | null) => void
}

export const DepthPanel = memo(function DepthPanel({
  target,
  onTarget,
  mobility,
  found,
  onMobility,
}: Readonly<DepthPanelProps>) {
  return (
    <Paper component="section" aria-label="My depth" variant="outlined" sx={{ p: 2 }}>
      <Stack spacing={1} sx={{ alignItems: 'flex-start' }}>
        <Typography variant="h6" component="h2">
          My depth
        </Typography>
        <Typography variant="body2" color="textSecondary">
          Not every body can squat to parallel. To find your own depth, film 3 slow squats from the
          side, as low as is comfortable with your heels down. Hold a chair or wall if you like, and
          pause for a second at the bottom. Skip this if you have pain or an injury. It is not a
          medical test.
        </Typography>
        {mobility && (
          <>
            <Typography>{describeMobility(mobility)}</Typography>
            {adviseMobility(mobility).map((advice) => (
              <Typography key={advice} color="warning">
                {advice}
              </Typography>
            ))}
          </>
        )}
        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
          <Button variant="outlined" disabled={!found} onClick={() => onMobility(found)}>
            Use this video as my mobility check
          </Button>
          {mobility && (
            <Button color="error" onClick={() => onMobility(null)}>
              Delete my depth
            </Button>
          )}
        </Stack>
        <ChoiceField
          label="Judge my squats by"
          value={target}
          choices={mobility ? DEPTH_TARGETS : DEPTH_GOALS}
          disabled={false}
          onChange={onTarget}
        />
      </Stack>
    </Paper>
  )
})
