/**
 * Purpose: Shows how many frames were read and how long each part took, so models can be compared.
 * How it works: It only displays the numbers that analyseVideo.ts collected, in a Material UI table.
 */
import { Paper, Table, TableBody, TableCell, TableRow, Typography } from '@mui/material'
import type { Analysis } from '../video/analyseVideo'

export function TimingPanel({ analysis }: Readonly<{ analysis: Analysis }>) {
  const { frames, fps } = analysis.recording
  const { delegate, modelMs, readMs, readMethod, totalSeconds, repeats, interruptions } =
    analysis.timing
  const found = frames.filter((skeleton) => skeleton !== null).length

  // The player is several times slower, so this tells you why a video took long.
  const how = readMethod === 'decoder' ? 'in one go' : 'jumping to each'

  /** One line of the table each: what it is, then its value. */
  const rows = [
    ['Frames read', `${frames.length}`],
    ['Person found in', `${found} frames`],
    ['Finding joints', `${modelMs.toFixed(0)} ms per frame on the ${delegate}`],
    ['Reading the video', `${readMs.toFixed(0)} ms per frame, ${how}`],
    ['Total', `${totalSeconds.toFixed(1)} s for ${(frames.length / fps).toFixed(1)} s of video`],
  ]
  if (interruptions > 0) rows.push(['Interrupted', `${interruptions}×, then carried on`])

  return (
    <Paper component="section" variant="outlined" sx={{ p: 2 }}>
      <Typography variant="h6" component="h2">
        Timing
      </Typography>
      <Table size="small">
        <TableBody>
          {rows.map(([label, value]) => (
            <TableRow key={label}>
              <TableCell component="th" scope="row" sx={{ pl: 0 }}>
                {label}
              </TableCell>
              <TableCell>{value}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {/* Many repeated frames mean the clip was filmed at a lower rate than was chosen. */}
      {repeats > frames.length / 4 && (
        <Typography variant="body2" color="textSecondary" sx={{ mt: 1 }}>
          This clip has fewer than {fps} frames per second, so many were read twice.
          {fps > 30 && ' Choose 30 for it next time.'}
        </Typography>
      )}
    </Paper>
  )
}
