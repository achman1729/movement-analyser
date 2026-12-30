/**
 * Purpose: Switches the logs on when the page opens.
 * How it works: It starts listening for errors, throws old entries away, and writes down which
 * browser and which build of the app this is, because errors often depend on those. It also notes how
 * long the page took to open.
 */
import { catchErrors } from './catchErrors'
import { log } from './log'
import { tidyEntries, type Details } from './logStore'

/** The file this code is in, such as index-B3xK9a.js. It has another name in every build. */
const { pathname } = new URL(import.meta.url)
const build = pathname.slice(pathname.lastIndexOf('/') + 1)

/** How many milliseconds after the click the first byte arrived, and the page was complete. */
function openingTimes(performance: Performance): Details {
  const [opening] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[]
  // Not every browser keeps track of this.
  if (!opening) return {}
  return {
    firstByteMs: Math.round(opening.responseStart),
    openedMs: Math.round(opening.loadEventStart),
  }
}

/** Starts logging. Call it once, before the app starts. */
export function startLogging(page: Window): void {
  catchErrors(page)
  void tidyEntries()
  page.addEventListener('load', () => {
    const { userAgent, hardwareConcurrency } = page.navigator
    log.info('page opened', {
      build,
      browser: userAgent,
      processors: hardwareConcurrency,
      width: page.innerWidth,
      height: page.innerHeight,
      // The fast way to read a video only exists on secure pages, so these two explain a slow analysis.
      securePage: page.isSecureContext,
      decoder: 'VideoDecoder' in page,
      ...openingTimes(page.performance),
    })
  })
}
