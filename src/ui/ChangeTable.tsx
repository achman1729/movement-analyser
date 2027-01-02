/**
 * Purpose: Shows a comparison: what clearly changed in words, then every number in a table.
 * How it works: The numbers come from engine/compareReps.ts and the words from ui/describeChange.ts.
 */
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material'
import type { Change } from '../engine/compareReps'
import { changeRow, describeChanges } from './describeChange'

interface ChangeTableProps {
  changes: Change[]
  /** What the two columns with numbers are called. */
  before: string
  after: string
}

export function ChangeTable({ changes, before, after }: Readonly<ChangeTableProps>) {
  return (
    <>
      {describeChanges(changes).map((sentence) => (
        <Typography key={sentence}>{sentence}</Typography>
      ))}
      <TableContainer>
        <Table size="small">
          <TableHead>
            <TableRow>
              {['', before, after, 'Change'].map((name) => (
                <TableCell key={name} sx={{ whiteSpace: 'nowrap' }}>
                  {name}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {changes.map((change) => {
              const [name, ...values] = changeRow(change)
              return (
                <TableRow key={name}>
                  <TableCell component="th" scope="row">
                    {name}
                  </TableCell>
                  {values.map((value, column) => (
                    <TableCell
                      key={[before, after, 'Change'][column]}
                      // A number stays on one line with its unit. The last column holds words.
                      sx={{ whiteSpace: column < 2 ? 'nowrap' : undefined }}
                    >
                      {value}
                    </TableCell>
                  ))}
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </TableContainer>
    </>
  )
}
