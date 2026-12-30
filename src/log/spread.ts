/**
 * Purpose: Sums up a long list of times in three numbers, so the logs don't need every frame.
 * How it works: The average alone hides hiccups. So it also gives the time that 95 of every 100
 * stay under, and the longest one.
 */

/** Three numbers about a list. All are 0 for an empty one. */
export interface Spread {
  average: number
  /** 95% of the values are at most this. */
  p95: number
  longest: number
}

/** Sums up a list of times in milliseconds, rounded to a tenth. */
export function spread(values: number[]): Spread {
  const sorted = values.toSorted((a, b) => a - b)
  const longest = sorted.at(-1)
  if (longest === undefined) return { average: 0, p95: 0, longest: 0 }
  const round = (value: number) => Math.round(value * 10) / 10
  return {
    average: round(sorted.reduce((sum, value) => sum + value, 0) / sorted.length),
    p95: round(sorted[Math.ceil(sorted.length * 0.95) - 1]),
    longest: round(longest),
  }
}
