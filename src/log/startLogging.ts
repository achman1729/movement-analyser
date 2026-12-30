/**
 * Purpose: Switches the logs on when the page opens.
 * How it works: It starts listening for errors, throws old entries away, and writes down which
 * browser and which build of the app this is, because errors often depend on those.
 */
import { catchErrors } from './catchErrors'
import { log } from './log'
import { tidyEntries } from './logStore'

/** The file this code is in, such as index-B3xK9a.js. It has another name in every build. */
const { pathname } = new URL(import.meta.url)
const build = pathname.slice(pathname.lastIndexOf('/') + 1)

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
    })
  })
}
