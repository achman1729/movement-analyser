/**
 * Purpose: Gets long work going again after an interruption. A phone pauses the page a while after
 * its screen turns off or you switch tabs, and can take the video decoder and the graphics card away.
 * How it works: It runs the work in attempts. When one fails or gets stuck, it waits until the page
 * is on the screen again and starts another, which goes on where the last one ended. If an attempt
 * gets nowhere although the page was on the screen all the time, something else is wrong, and it
 * gives up.
 */
import { log } from '../log/log'

/** After how many seconds without a sign of life the work counts as stuck. */
const STUCK_SECONDS = 15

/** Waits until the page is on the screen. Fails when cancelled. */
function untilVisible(cancel: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const check = () => {
      if (document.hidden) return
      document.removeEventListener('visibilitychange', check)
      resolve()
    }
    document.addEventListener('visibilitychange', check)
    cancel.addEventListener('abort', () => reject(cancel.reason), { once: true })
    check()
  })
}

/**
 * Runs `attempt` until it succeeds. Each attempt gets a signal that tells it to clean up, which
 * always comes at the end, and a function to call at every sign of life. The first call starts the
 * check for getting stuck. `done` says how far the work is.
 */
export async function carryOn<Result>(
  attempt: (signal: AbortSignal, alive: () => void) => Promise<Result>,
  done: () => number,
  cancel: AbortSignal,
): Promise<Result> {
  for (;;) {
    cancel.throwIfAborted()
    const before = done()
    const controller = new AbortController()
    const { signal } = controller
    const onCancel = () => controller.abort(cancel.reason)
    cancel.addEventListener('abort', onCancel)

    // Whether the page was off the screen at any time during this attempt.
    let wasHidden = document.hidden
    const onChange = () => {
      wasHidden ||= document.hidden
    }
    document.addEventListener('visibilitychange', onChange)

    // Counts seconds instead of looking at the clock: a paused page doesn't count, so the time it
    // was paused isn't mistaken for being stuck.
    let quietSeconds: number | null = null
    const timer = setInterval(() => {
      if (quietSeconds !== null && ++quietSeconds >= STUCK_SECONDS) {
        controller.abort(new Error('The analysis got stuck. Try it again.'))
      }
    }, 1000)

    // A promise that only ever fails: when cancelled or stuck.
    const stopped = new Promise<never>((_resolve, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), { once: true })
    })
    const alive = () => {
      quietSeconds = 0
    }
    try {
      return await Promise.race([attempt(signal, alive), stopped])
    } catch (error) {
      cancel.throwIfAborted()
      if (!wasHidden && done() === before) throw error
      log.warn('analysis interrupted', error, { done: done(), wasHidden })
    } finally {
      clearInterval(timer)
      cancel.removeEventListener('abort', onCancel)
      document.removeEventListener('visibilitychange', onChange)
      controller.abort()
    }
    await untilVisible(cancel)
  }
}
