/**
 * Purpose: The card that shows how to film a set, before you choose a video.
 * How it works: The tips that matter most come first. The page shows it while there is no
 * video, so it's out of the way once you have one.
 */
import { List, ListItem, ListItemText, Paper, Typography } from '@mui/material'

/** What to do, then how or why. */
const FILMING_TIPS: readonly (readonly [tip: string, why: string])[] = [
  [
    'Film straight from the side',
    'From an angle, the thigh and torso look shorter and the angles are wrong.',
  ],
  [
    'Put the phone at hip height, about 3 m away',
    'Use a tripod or a bench, and keep the phone upright and level.',
  ],
  [
    'Keep your whole body in the picture',
    'Head, feet and bar should stay in view for the entire set.',
  ],
  ['Use the 1× lens', 'The 0.5× lens bends the edges of the picture.'],
  ['Film at 60 frames per second if you can', '30 is enough if your phone has nothing higher.'],
  [
    'Keep the light in front of you or above you',
    'A bright window behind you turns you into a shadow.',
  ],
  ['Wear fitted clothes', 'Loose clothes hide your hips and knees.'],
  [
    'Keep the space between you and the phone clear',
    'Plates, racks and people can hide your joints.',
  ],
]

export function GuidePanel() {
  return (
    <Paper component="section" aria-label="How to film your set" variant="outlined" sx={{ p: 2 }}>
      <Typography variant="h6" component="h2">
        How to film your set
      </Typography>
      <List dense disablePadding>
        {FILMING_TIPS.map(([tip, why]) => (
          <ListItem key={tip} disableGutters>
            <ListItemText primary={tip} secondary={why} />
          </ListItem>
        ))}
      </List>
    </Paper>
  )
}
