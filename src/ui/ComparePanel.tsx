/**
 * Purpose: The card that compares this set with one you analysed before, to see what one change did,
 * such as raising your heels.
 * How it works: The past sets come from this device's storage. The one you choose is measured in the
 * same way as this one, and then engine/compareReps.ts puts the two side by side.
 */
import { Chip, Paper, Stack, Typography } from '@mui/material'
import { memo, useEffect, useState } from 'react'
import { compareReps, repsOf } from '../engine/compareReps'
import type { RepMeasures } from '../engine/measureReps'
import { listSets, openSet, type PastSet } from '../storage/pastSets'
import { ChangeTable } from './ChangeTable'
import { ChoiceField } from './ChoiceField'
import { describeDate } from './describePastSet'

interface ComparePanelProps {
  reps: RepMeasures[]
  /** What this set is stored under, so it isn't compared with itself. Null if it isn't stored. */
  savedAs: PastSet | null
  /** The highest angle of the thigh that counts as a squat. */
  highest: number
}

/** The choice for no set at all. The other choices are the moments the sets were analysed. */
const NONE = 0

export const ComparePanel = memo(function ComparePanel({
  reps,
  savedAs,
  highest,
}: Readonly<ComparePanelProps>) {
  const [sets, setSets] = useState<PastSet[]>([])
  const [chosen, setChosen] = useState(NONE)
  const [others, setOthers] = useState<RepMeasures[] | null>(null)
  const ownTime = savedAs?.[0]
  useEffect(() => {
    void listSets().then((all) => setSets(all.filter(([time]) => time !== ownTime)))
  }, [ownTime])

  /** Opens the chosen set and measures its reps. */
  async function handleChoice(time: number) {
    setChosen(time)
    setOthers(null)
    const set = sets.find(([analysedAt]) => analysedAt === time)
    if (!set) return
    setOthers(repsOf(await openSet(set), highest))
  }

  return (
    <Paper component="section" aria-label="Compare two sets" variant="outlined" sx={{ p: 2 }}>
      <Stack spacing={1}>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <Typography variant="h6" component="h2">
            Compare two sets
          </Typography>
          <Chip label="Trial" size="small" color="warning" variant="outlined" />
        </Stack>
        <Typography variant="body2" color="textSecondary">
          See what one change does. For example, film one set with flat feet and one with your heels
          raised. Keep the weight and the spot of the camera the same. Or compare a set with one
          from weeks ago. The number after ± is how much the reps of a set differ.
        </Typography>
        {sets.length === 0 ? (
          <Typography>Analyse another set first. Then you can compare the two here.</Typography>
        ) : (
          <ChoiceField
            label="Compare this set with"
            value={chosen}
            choices={[
              [NONE, 'Choose a set'],
              ...sets.map((set): [number, string] => [set[0], `${set[1]}, ${describeDate(set)}`]),
            ]}
            disabled={false}
            onChange={handleChoice}
          />
        )}
        {others?.length === 0 && (
          <Typography>That set has no squats seen from the side.</Typography>
        )}
        {others && others.length > 0 && (
          <ChangeTable changes={compareReps(others, reps)} before="Other set" after="This set" />
        )}
      </Stack>
    </Paper>
  )
})
