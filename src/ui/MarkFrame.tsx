/**
 * Purpose: Lets you press points on the frame the video shows, such as three joints or the plate of a
 * barbell.
 * How it works: It copies that frame over the player. That also hides the skeleton, so the app's own
 * answer can't influence yours. You press the points one by one, and can drag each of them
 * afterwards. The drawing has the video's own size, so the points are in video pixels.
 */
import { Box, Button, Stack, Typography } from '@mui/material'
import { type PointerEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import type { Point } from '../engine/types'
import { movePoint, type Placed, pressAt, TOO_CLOSE } from './placePoints'
import { LAYER } from './theme'

interface MarkFrameProps {
  player: HTMLVideoElement
  /** What to press, in this order. */
  prompts: string[]
  /** What to draw between the points. Gets their places, and how thick a line should be. */
  children: (points: Point[], line: number) => ReactNode
  /** What the button says once all points are there, or TOO_CLOSE. */
  keepLabel: (points: Point[]) => string
  onKeep: (points: Point[]) => void
  onCancel: () => void
}

export function MarkFrame({
  player,
  prompts,
  children,
  keepLabel,
  onKeep,
  onCancel,
}: Readonly<MarkFrameProps>) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [placed, setPlaced] = useState<Placed>({ points: [], held: 0 })
  // Where the finger or mouse was last. Null while it isn't pressing.
  const lastRef = useRef<Point | null>(null)
  const { videoWidth: width, videoHeight: height } = player

  useEffect(() => {
    const canvas = canvasRef.current!
    canvas.getContext('2d')!.drawImage(player, 0, 0, width, height)
    canvas.scrollIntoView({ block: 'nearest' })
  }, [player, width, height])

  /** Where on the video this is, in its own pixels. */
  function videoPoint(event: PointerEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect()
    return {
      x: ((event.clientX - box.left) / box.width) * width,
      y: ((event.clientY - box.top) / box.height) * height,
    }
  }

  function handleDown(event: PointerEvent<SVGSVGElement>) {
    // Keep hearing about this finger, even when it leaves the picture.
    event.currentTarget.setPointerCapture(event.pointerId)
    const at = videoPoint(event)
    lastRef.current = at
    setPlaced(({ points }) => pressAt(points, at, prompts.length))
  }

  function handleMove(event: PointerEvent<SVGSVGElement>) {
    const last = lastRef.current
    if (!last) return
    const at = videoPoint(event)
    lastRef.current = at
    setPlaced((now) => movePoint(now, at.x - last.x, at.y - last.y))
  }

  function handleUp() {
    lastRef.current = null
  }

  const { points } = placed
  const complete = points.length === prompts.length
  const label = complete ? keepLabel(points) : ''
  // Lines and dots grow with the video, like those of the skeleton.
  const scale = Math.max(width, height) / 1000

  return (
    <Box sx={{ ...LAYER, pointerEvents: 'auto', bgcolor: 'black' }}>
      <Box component="canvas" ref={canvasRef} width={width} height={height} sx={LAYER} />
      <Box
        component="svg"
        role="img"
        aria-label="Frame to measure"
        viewBox={`0 0 ${width} ${height}`}
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
        onPointerCancel={handleUp}
        // A finger moves a point here, and doesn't scroll the page.
        sx={{ ...LAYER, touchAction: 'none', cursor: 'crosshair' }}
      >
        {children(points, 3 * scale)}
        {points.map(({ x, y }, index) => (
          <circle
            key={prompts[index]}
            cx={x}
            cy={y}
            r={9 * scale}
            fill="rgba(34, 211, 238, 0.25)"
            stroke="#22d3ee"
            strokeWidth={3 * scale}
          />
        ))}
      </Box>
      <Stack
        direction="row"
        spacing={1}
        sx={{
          position: 'absolute',
          insetInline: 0,
          top: 0,
          p: 1,
          alignItems: 'center',
          color: 'white',
          bgcolor: 'rgba(0, 0, 0, 0.7)',
        }}
      >
        <Typography role="status" variant="body2" sx={{ flexGrow: 1 }}>
          {complete ? 'Drag a point to move it.' : prompts[points.length]}
        </Typography>
        <Button size="small" color="inherit" onClick={onCancel}>
          Cancel
        </Button>
        {complete && (
          <Button
            size="small"
            variant="contained"
            disabled={label === TOO_CLOSE}
            onClick={() => onKeep(points)}
          >
            {label}
          </Button>
        )}
      </Stack>
    </Box>
  )
}
