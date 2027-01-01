/**
 * Purpose: The texts of the mobility check: what it found, and when to film it again.
 * How it works: It never says why you stop where you do, or whether that's good or bad. One camera
 * can't tell, because strength, balance and confidence play a part too.
 */
import { ownLimit, type Mobility } from '../engine/mobility'

/** Squats that differ by more than this many degrees don't show one clear depth. */
const MAX_SPREAD = 8

/** An angle against a level thigh, such as "12° above level". */
function fromLevel(angle: number): string {
  const size = Math.abs(Math.round(angle))
  if (size === 0) return 'level'
  return `${size}° ${angle > 0 ? 'above' : 'below'} level`
}

/** What the check found, and what that means for a set. */
export function describeMobility(mobility: Mobility): string {
  const { thigh, date } = mobility
  const limit = fromLevel(ownLimit(mobility))
  return `On ${date}, your thighs went down to ${fromLevel(thigh)}. A squat is deep enough for you from ${limit}, and deeper is fine too.`
}

/** What to do better next time, if anything. */
export function adviseMobility({ squats, spread, heelsUp }: Mobility): string[] {
  const texts: string[] = []
  if (squats < 3) texts.push('Film 3 squats for a result you can rely on.')
  if (spread > MAX_SPREAD) texts.push('Your squats differ a lot in depth, so film them again.')
  if (heelsUp > 0) {
    texts.push('Your heels came up, which can make you look deeper than you are. Keep them down.')
  }
  return texts
}
