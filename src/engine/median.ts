/**
 * Purpose: The number in the middle of a list, so one odd frame changes nothing.
 * How it works: It sorts the numbers and takes the one halfway.
 */

/** The median. Undefined for an empty list, and the higher one of the two in an even list. */
export const median = (values: number[]): number | undefined =>
  values.toSorted((a, b) => a - b)[values.length >> 1]
