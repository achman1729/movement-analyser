/**
 * Purpose: The words for the question whether a squat was deep enough.
 * How it works: Each verdict has a title and an explanation. The app says how far it can be off, so a
 * verdict is never more certain than the numbers behind it.
 */
import type { Lift, Verdict } from '../engine/judgeLifts'
import { LIFT_LIMITS } from '../engine/limits'

export const VERDICT_TEXTS: Record<Verdict, [title: string, meaning: string]> = {
  yes: ['Deep enough', 'The top of the thigh went below the top of the knee.'],
  unsure: [
    'Too close to call',
    `The app can be about ${LIFT_LIMITS.doubt}° off, and this is closer to the line than that.`,
  ],
  no: ['Not deep enough', 'The top of the thigh stayed above the top of the knee.'],
}

/** Such as "Thigh 3° below level". */
export function describeThigh({ thigh }: Lift): string {
  const size = Math.abs(Math.round(thigh))
  if (size === 0) return 'Thigh level'
  return `Thigh ${size}° ${thigh > 0 ? 'above' : 'below'} level`
}

/** What the button of a lift says. */
export const nameLift = ({ rep }: Lift) => (rep === null ? 'Lowest moment' : `Rep ${rep + 1}`)

/** What to know before the verdicts, or null when the clip has whole reps to judge. */
export function explainLifts(reps: number, lifts: number): string | null {
  if (lifts === 0) return 'No squat found. The video has to show the lowest moment, from the side.'
  if (reps > 0) return null
  return 'This video shows no whole squat, so the app looked at its lowest moment.'
}
