/**
 * Purpose: The card with the sets you analysed before. Pressing one opens it.
 * How it works: The list comes from this device's storage (storage/pastSets.ts). The card stays away
 * until there is something in it.
 */
import { List, ListItem, ListItemButton, ListItemText, Paper, Typography } from '@mui/material'
import { useEffect, useState } from 'react'
import { listSets, type PastSet } from '../storage/pastSets'
import { describeDate } from './describePastSet'

export function PastSets({ onOpen }: Readonly<{ onOpen: (set: PastSet) => void }>) {
  const [sets, setSets] = useState<PastSet[]>([])
  useEffect(() => void listSets().then(setSets), [])

  if (sets.length === 0) return null
  return (
    <Paper component="section" aria-label="Past sets" variant="outlined" sx={{ p: 2 }}>
      <Typography variant="h6" component="h2">
        Past sets
      </Typography>
      <Typography variant="body2" color="textSecondary">
        These are kept on this device only, without the video.
      </Typography>
      <List dense disablePadding sx={{ maxHeight: 320, overflow: 'auto' }}>
        {sets.map((set) => (
          <ListItem key={set.join(' ')} disablePadding>
            <ListItemButton onClick={() => onOpen(set)}>
              <ListItemText primary={set[1]} secondary={describeDate(set)} />
            </ListItemButton>
          </ListItem>
        ))}
      </List>
    </Paper>
  )
}
