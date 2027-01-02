/**
 * Purpose: Shows a set you analysed before: its skeleton on a dark background, and everything that
 * was measured.
 * How it works: The joints are all there, so the panels are the same as right after the analysis.
 * There is no video, so a stand-in (video/stillPlayer.ts) remembers which moment is showing.
 */
import { Box, Button, Stack, Typography } from '@mui/material'
import { useRef, useState } from 'react'
import type { Recording } from '../engine/recording'
import type { PastSet } from '../storage/pastSets'
import { StillPlayer } from '../video/stillPlayer'
import { FramePanel } from './FramePanel'

interface OpenedSetProps {
  recording: Recording
  savedAs: PastSet
  onClose: () => void
  onDelete: () => void
}

export function OpenedSet({ recording, savedAs, onClose, onDelete }: Readonly<OpenedSetProps>) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [player] = useState(() => new StillPlayer())
  const { clip, width, height } = recording
  return (
    <>
      <Typography variant="h6" component="h2" sx={{ overflowWrap: 'anywhere' }}>
        {clip}
      </Typography>
      <Stack direction="row" spacing={1}>
        <Button variant="outlined" onClick={onClose}>
          Close
        </Button>
        <Button color="error" onClick={onDelete}>
          Delete this set
        </Button>
      </Stack>
      <Box
        component="canvas"
        ref={canvasRef}
        width={width}
        height={height}
        role="img"
        aria-label="Skeleton"
        // As wide as the page, but never taller than half of the screen.
        sx={{
          width: `min(100%, calc(50vh * ${width / height}))`,
          alignSelf: 'center',
          borderRadius: 1,
          bgcolor: 'black',
        }}
      />
      <FramePanel
        recording={recording}
        savedAs={savedAs}
        player={player}
        filmed={null}
        canvasRef={canvasRef}
      />
    </>
  )
}
