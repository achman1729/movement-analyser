/**
 * Purpose: The words about past sets: when one was analysed, and whether it was kept.
 * How it works: The browser writes the date and time the way the device does.
 */
import type { PastSet } from '../storage/pastSets'

/** Such as "1 Jan 2027, 4:30 pm". The language is the device's own, unless a test picks one. */
export function describeDate([analysedAt]: PastSet, language?: string): string {
  return new Date(analysedAt).toLocaleString(language, { dateStyle: 'medium', timeStyle: 'short' })
}

/** Whether the set you just analysed is in the list. */
export function describeKept(kept: boolean): string {
  return kept
    ? 'This set is in your past sets. Remove the video to see them.'
    : 'This browser could not keep this set. Save the joints as a file to look at them later.'
}
