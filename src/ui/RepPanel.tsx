/**
 * Purpose: Shows how many reps the set has, a slider with a mark at the bottom of each, and a table
 * with what was measured.
 * How it works: The slider moves the video, and follows it. The browser's own slider in the video
 * can't have marks, which is why there is a second one here. The table is only built again when the
 * video gets to another rep, and not for every picture.
 */
import {
  Button,
  Paper,
  Slider,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material'
import { memo, useMemo } from 'react'
import type { RepMeasures } from '../engine/measureReps'
import { frameTime } from '../engine/recording'
import { jumpTo } from '../video/followVideo'
import { describeRep, REP_COLUMNS } from './describeRep'

interface RepTableProps {
  reps: RepMeasures[]
  /** The rep on screen, counted from 0, or -1 between two reps. */
  current: number
  fps: number
  player: HTMLVideoElement
}

const RepTable = memo(function RepTable({ reps, current, fps, player }: Readonly<RepTableProps>) {
  return (
    // It scrolls on its own: sideways on a phone, and down in a long set.
    <TableContainer sx={{ maxHeight: 360 }}>
      <Table stickyHeader size="small" sx={{ whiteSpace: 'nowrap' }}>
        <TableHead>
          <TableRow>
            {['Rep', ...REP_COLUMNS].map((name) => (
              <TableCell key={name}>{name}</TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {reps.map((rep, index) => (
            <TableRow key={rep.bottom} selected={index === current}>
              <TableCell component="th" scope="row">
                <Button size="small" onClick={() => jumpTo(player, frameTime(rep.bottom, fps))}>
                  Rep {index + 1}
                </Button>
              </TableCell>
              {describeRep(rep).map((text, column) => (
                <TableCell key={REP_COLUMNS[column]}>{text}</TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  )
})

interface RepPanelProps {
  reps: RepMeasures[]
  /** The frame on screen, and how many there are. */
  index: number
  total: number
  fps: number
  player: HTMLVideoElement
}

export function RepPanel({ reps, index, total, fps, player }: Readonly<RepPanelProps>) {
  const marks = useMemo(() => reps.map(({ bottom }) => ({ value: bottom })), [reps])
  return (
    <Paper component="section" aria-label="Reps" variant="outlined" sx={{ p: 2 }}>
      <Typography variant="h6" component="h2">
        {reps.length === 1 ? '1 rep' : `${reps.length} reps`}
      </Typography>
      <Slider
        aria-label="Moment in the video"
        size="small"
        value={index}
        max={total - 1}
        marks={marks}
        getAriaValueText={(frame) => `${frameTime(frame, fps).toFixed(1)} seconds`}
        sx={{
          '& .MuiSlider-mark': { width: 3, height: 14, opacity: 1, bgcolor: 'secondary.main' },
        }}
        onChange={(_event, frame) => jumpTo(player, frameTime(frame, fps))}
      />
      {reps.length > 0 && (
        <>
          <Typography variant="body2" color="textSecondary">
            Each mark is the bottom of a rep. Press a rep to go there. Depth says how your thigh
            lies: level means that the hip is as low as the knee.
          </Typography>
          <RepTable
            reps={reps}
            current={reps.findIndex(({ start, end }) => index >= start && index <= end)}
            fps={fps}
            player={player}
          />
        </>
      )}
    </Paper>
  )
}
