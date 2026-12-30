/**
 * Purpose: Smooths a list of numbers, one per frame, such as the height of the hip over a set.
 * How it works: The model's points shake a little from frame to frame. A Butterworth low-pass filter
 * keeps slow changes, like a squat, and takes out fast ones, like that shaking. A filter always runs
 * a bit late, so it goes over the list twice: forwards, then backwards. The two delays cancel out,
 * and the bottom of a squat stays at the frame where it was.
 */

/** Movements faster than this many times per second are taken out. */
const CUTOFF_HZ = 6

/** Going over a list twice filters more than once does. This makes up for it (Winter, 2009). */
const TWO_PASSES = 0.802

/** How much of the list to mirror past both ends, in seconds, so the filter has time to settle. */
const MARGIN_SECONDS = 0.5

/** Runs the filter over the list once, from start to end. */
function filterOnce(values: number[], fps: number): number[] {
  // The standard formulas for a second-order Butterworth filter. Each new value is a mix of the last
  // three values that went in and the last two that came out.
  const c = TWO_PASSES / Math.tan((Math.PI * CUTOFF_HZ) / fps)
  const a0 = 1 / (1 + Math.SQRT2 * c + c * c)
  const b1 = 2 * a0 * (1 - c * c)
  const b2 = a0 * (1 - Math.SQRT2 * c + c * c)
  // Before the start, act as if the first value had always been there.
  let [in1, in2, out1, out2] = new Array<number>(4).fill(values[0])
  return values.map((value) => {
    const out = a0 * (value + 2 * in1 + in2) - b1 * out1 - b2 * out2
    in2 = in1
    in1 = value
    out2 = out1
    out1 = out
    return out
  })
}

/** Smooths the values without shifting them in time. It needs more than 12 frames per second. */
export function smooth(values: number[], fps: number): number[] {
  // Carry the movement on past both ends, by turning the nearest part of the list half a turn.
  const margin = Math.min(values.length - 1, Math.round(MARGIN_SECONDS * fps))
  if (margin < 1) return values
  const last = values.length - 1
  const before = Array.from({ length: margin }, (_, i) => 2 * values[0] - values[margin - i])
  const after = Array.from({ length: margin }, (_, i) => 2 * values[last] - values[last - 1 - i])

  const forwards = filterOnce([...before, ...values, ...after], fps)
  const backwards = filterOnce(forwards.toReversed(), fps).toReversed()
  return backwards.slice(margin, margin + values.length)
}
