/**
 * Purpose: Stops the phone from turning its screen off during an analysis, because a phone pauses
 * the page soon after that.
 * How it works: It asks the browser for a "wake lock". Browsers only give one on https:// and
 * localhost pages, and take it back when you switch tabs, so it asks again when you return.
 */

/** Keeps the screen on until you call the function it returns. */
export function keepScreenOn(): () => void {
  let lock: WakeLockSentinel | null = null
  let ended = false

  async function ask() {
    if (!('wakeLock' in navigator) || document.hidden) return
    try {
      lock = await navigator.wakeLock.request('screen')
      // The analysis can end while the browser is still answering.
      if (ended) await lock.release()
    } catch {
      // The browser may refuse, for example when the battery is low. The analysis works without it.
    }
  }

  const onChange = () => void ask()
  document.addEventListener('visibilitychange', onChange)
  onChange()

  return () => {
    ended = true
    document.removeEventListener('visibilitychange', onChange)
    lock?.release().catch(() => {})
  }
}
