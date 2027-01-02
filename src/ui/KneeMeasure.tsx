/**
 * Purpose: Lets you measure the knee by hand, on the frame the video shows.
 * How it works: You press the hip, the knee and the ankle on the picture (MarkFrame.tsx), and this
 * draws the leg between them and works out the angle.
 */
import type { KneePoints } from '../engine/labels'
import { MarkFrame } from './MarkFrame'
import { describeAngle } from './placePoints'

/** What to press, in this order. */
const PROMPTS = [
  'Press the hip: the bone you can feel at the side.',
  'Press the middle of the knee.',
  'Press the ankle bone that sticks out.',
]

interface KneeMeasureProps {
  player: HTMLVideoElement
  onKeep: (points: KneePoints) => void
  onCancel: () => void
}

export function KneeMeasure({ player, onKeep, onCancel }: Readonly<KneeMeasureProps>) {
  return (
    <MarkFrame
      player={player}
      prompts={PROMPTS}
      keepLabel={describeAngle}
      onKeep={([hip, knee, ankle]) => onKeep({ hip, knee, ankle })}
      onCancel={onCancel}
    >
      {(points, line) => (
        <polyline
          points={points.map(({ x, y }) => `${x},${y}`).join(' ')}
          fill="none"
          stroke="#22d3ee"
          strokeWidth={line}
        />
      )}
    </MarkFrame>
  )
}
