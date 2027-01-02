/**
 * Purpose: Finds a small round patch, such as the plate of a barbell, back in another picture.
 * How it works: It lays the patch on every spot of the picture, and compares how light and dark go
 * together there. That comparison (a correlation) doesn't mind when the whole picture gets lighter or
 * darker. Between two pixels, it estimates where the best spot must have been.
 */
import type { Point } from './types'

/** A picture in shades of grey, with one number per pixel, row by row. */
export interface GreyPicture {
  width: number
  height: number
  grey: Float32Array
}

/** A round piece of a picture: where its pixels are and how light they are, compared to each other. */
export interface Patch {
  /** How many pixels wide and high. */
  size: number
  pixels: { x: number; y: number; light: number }[]
}

/** Where the patch fits best: its middle, and how well it fits, up to 1. */
export interface Match extends Point {
  score: number
}

/** Turns the pixels of a canvas, four numbers each, into shades of grey. */
export function toGrey({ data, width, height }: ImageData): GreyPicture {
  const grey = new Float32Array(width * height)
  // How bright the eye finds red, green and blue.
  grey.forEach((_, i) => {
    grey[i] = 0.299 * data[4 * i] + 0.587 * data[4 * i + 1] + 0.114 * data[4 * i + 2]
  })
  return { width, height, grey }
}

/** Cuts a round patch of this size out of the middle of a picture. Null if it's one even colour. */
export function cutPatch({ width, height, grey }: GreyPicture, size: number): Patch | null {
  const left = (width - size) / 2
  const top = (height - size) / 2
  const middle = (size - 1) / 2
  const pixels: Patch['pixels'] = []
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // The corners show what is behind the plate, and that stays where it is.
      if (Math.hypot(x - middle, y - middle) > size / 2) continue
      pixels.push({ x, y, light: grey[(top + y) * width + left + x] })
    }
  }
  const average = pixels.reduce((sum, { light }) => sum + light, 0) / pixels.length
  const spread = Math.sqrt(pixels.reduce((sum, { light }) => sum + (light - average) ** 2, 0))
  if (spread < 1) return null
  return { size, pixels: pixels.map((p) => ({ ...p, light: (p.light - average) / spread })) }
}

/** How well a patch fits with its top left corner here: 1 is exactly the same, 0 nothing alike. */
function scoreAt({ width, grey }: GreyPicture, { pixels }: Patch, left: number, top: number) {
  let sum = 0
  let squares = 0
  let together = 0
  for (const { x, y, light } of pixels) {
    const value = grey[(top + y) * width + left + x]
    sum += value
    squares += value * value
    together += value * light
  }
  const spread = Math.sqrt(Math.max(0, squares - (sum * sum) / pixels.length))
  return spread < 1 ? 0 : together / spread
}

/**
 * Where a curve through three neighbours has its top, from -0.5 to 0.5 pixels off the middle one. The
 * middle one is the highest, so the curve always has a top.
 */
const topOf = (before: number, middle: number, after: number) =>
  (before - after) / (2 * (before - 2 * middle + after))

/** Finds the spot where these patches, which have the same size, fit best on average. */
export function findPatch(picture: GreyPicture, patches: Patch[]): Match {
  const { size } = patches[0]
  const columns = picture.width - size + 1
  const rows = picture.height - size + 1
  const scores = Array.from({ length: columns * rows }, (_, i) => {
    const fits = patches.map((patch) =>
      scoreAt(picture, patch, i % columns, Math.floor(i / columns)),
    )
    return fits.reduce((sum, fit) => sum + fit, 0) / fits.length
  })
  const best = scores.reduce((top, score, i) => (score > scores[top] ? i : top), 0)
  const column = best % columns
  const row = Math.floor(best / columns)
  const score = scores[best]
  // At the edge there is no neighbour on one side, so there it stays with whole pixels.
  const shift = (place: number, count: number, step: number) =>
    place > 0 && place < count - 1 ? topOf(scores[best - step], score, scores[best + step]) : 0
  return {
    x: column + size / 2 + shift(column, columns, 1),
    y: row + size / 2 + shift(row, rows, columns),
    score,
  }
}
