/**
 * Purpose: Turns what is wrong with a video into sentences that also say how to film it better.
 * How it works: One sentence for each problem, and none for a good video.
 */
import type { ClipProblems } from '../engine/checkClip'

export function describeProblems({ wrongView, turned, hidden }: ClipProblems): string[] {
  const texts: string[] = []
  if (wrongView) {
    texts.push('The form checks only work from the side, so they are left out for this video.')
  }
  if (turned) {
    texts.push(
      'The camera was not straight from the side, so the angles can be wrong. Next time, put it level with your hip and look straight at your side.',
    )
  }
  if (hidden.length > 0) {
    texts.push(
      `Often hidden or out of the picture: ${hidden.join(', ')}. What needs them can be missing or wrong. Next time, keep your whole body in the picture, with nothing in front of it.`,
    )
  }
  return texts
}
