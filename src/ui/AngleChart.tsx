/**
 * Purpose: Shows the angles of the whole set in one chart, with a line at the moment on screen.
 * How it works: MUI X draws the chart. Drawing it takes too long to do again for every picture of the
 * video, so only the small Cursor follows the replay. This file is loaded once there is something to
 * show, because the chart is a big part of the app's code.
 */
import { Paper, Typography } from '@mui/material'
import { ChartsReferenceLine } from '@mui/x-charts/ChartsReferenceLine'
import { LineChart } from '@mui/x-charts/LineChart'
import { memo, useEffect, useMemo, useState } from 'react'
import { ANGLE_LABELS, ANGLE_NAMES, type SetAngles } from '../engine/angles'
import { frameTime } from '../engine/recording'
import { followVideo, jumpTo } from '../video/followVideo'

/** One colour per angle, checked for colour blindness. Dark pages need slightly different ones. */
const COLORS = {
  light: ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac'],
  dark: ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b'],
}

/** A line at the moment the video shows. */
function Cursor({ player }: Readonly<{ player: HTMLVideoElement }>) {
  const [time, setTime] = useState(0)
  useEffect(() => followVideo(player, setTime), [player])
  return <ChartsReferenceLine x={time} lineStyle={{ strokeWidth: 2 }} />
}

interface AngleChartProps {
  angles: SetAngles['angles']
  fps: number
  player: HTMLVideoElement
}

function AngleChart({ angles, fps, player }: Readonly<AngleChartProps>) {
  const times = useMemo(() => angles.knee.map((_, index) => frameTime(index, fps)), [angles, fps])
  return (
    <Paper component="section" aria-label="Angles" variant="outlined" sx={{ p: 2 }}>
      <Typography variant="h6" component="h2">
        Angles
      </Typography>
      <Typography variant="body2" color="textSecondary">
        Tap the chart to go to that moment, or a name to hide its line.
      </Typography>
      <LineChart
        height={320}
        skipAnimation
        colors={(mode) => COLORS[mode]}
        series={ANGLE_NAMES.map((name) => ({
          id: name,
          label: ANGLE_LABELS[name],
          data: angles[name],
          showMark: false,
          curve: 'linear',
          valueFormatter: (value) => (value === null ? 'not visible' : `${Math.round(value)}°`),
        }))}
        xAxis={[
          {
            data: times,
            // Without this, the axis would end at a round number, after the end of the video.
            domainLimit: 'strict',
            valueFormatter: (time: number, { location }: { location: string }) =>
              `${time.toFixed(location === 'tooltip' ? 2 : 1)} s`,
          },
        ]}
        yAxis={[{ width: 44, max: 180, valueFormatter: (angle: number) => `${angle}°` }]}
        grid={{ horizontal: true }}
        margin={{ left: 0, right: 16 }}
        slotProps={{ legend: { toggleVisibilityOnClick: true } }}
        // It's only null for a chart without an axis.
        onAxisClick={(_event, point) => jumpTo(player, times[point!.dataIndex])}
      >
        <Cursor player={player} />
      </LineChart>
    </Paper>
  )
}

export default memo(AngleChart)
