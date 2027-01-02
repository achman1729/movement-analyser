/**
 * Purpose: Saves text or a picture as a file on your phone or laptop.
 * How it works: Browsers download through links, so it makes a hidden link to it, clicks it
 * and cleans up afterwards.
 */

/** The name of a file that belongs to a clip: squat-01.json for squat-01.mp4, if it ends in ".json". */
export function nameFor(clip: string, ending: string): string {
  return `${clip.replace(/\.[^.]+$/, '')}${ending}`
}

/** Saves the text of a JSON file in the browser's downloads. */
export function downloadText(fileName: string, text: string): void {
  downloadFile(fileName, new Blob([text], { type: 'application/json' }))
}

/** Saves any file, such as a picture, in the browser's downloads. */
export function downloadFile(fileName: string, file: Blob): void {
  // A temporary address for the file, which only exists inside this browser tab.
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  // Some browsers start the download a moment after the click, so keep the address alive for them.
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
