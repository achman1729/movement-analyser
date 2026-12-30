/**
 * Purpose: Saves text as a file on your phone or laptop.
 * How it works: Browsers download through links, so it makes a hidden link to the text, clicks it
 * and cleans up afterwards.
 */

/** The name of a file that belongs to a clip: squat-01.json for squat-01.mp4. */
export function jsonNameFor(clip: string, ending = ''): string {
  return `${clip.replace(/\.[^.]+$/, '')}${ending}.json`
}

/** Saves text as a file in the browser's downloads. */
export function downloadText(fileName: string, text: string): void {
  // A temporary address for the text, which only exists inside this browser tab.
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  // Some browsers start the download a moment after the click, so keep the address alive for them.
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
