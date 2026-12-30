/**
 * Purpose: Logs what no other code notices: errors that nobody handled, and signs of a break-in.
 * How it works: The browser reports errors to the page in two ways: one for ordinary errors, and one
 * for promises that failed while nobody was waiting for them. It also reports everything that the
 * website's security header stops, such as code that tries to send something to another address.
 */
import { log } from './log'

/** MediaPipe reports its own usage here every minute. The header stops that on purpose. */
const USAGE_REPORTS = 'https://odml.pa.googleapis.com'

/** An address up to the question mark, because what follows can hold personal data. */
const withoutQuery = (address: string | null) => (address ?? '').split(/[?#]/)[0]

/** Starts listening. Call it once, before the app starts. */
export function catchErrors(page: EventTarget): void {
  page.addEventListener('error', (event) => {
    const { error, message } = event as ErrorEvent
    // An error from another website's code arrives without details, only with a message.
    log.error('unexpected error', error ?? message)
  })
  page.addEventListener('unhandledrejection', (event) => {
    log.error('unexpected error in a promise', (event as PromiseRejectionEvent).reason)
  })
  page.addEventListener('securitypolicyviolation', (event) => {
    const blocked = event as SecurityPolicyViolationEvent
    const address = withoutQuery(blocked.blockedURI)
    if (address.startsWith(USAGE_REPORTS)) {
      log.info('usage report stopped')
      return
    }
    log.warn('blocked by the security header', `${blocked.effectiveDirective} stopped this`, {
      // What was stopped, and which code tried it.
      rule: blocked.effectiveDirective,
      blocked: address,
      file: withoutQuery(blocked.sourceFile),
      line: blocked.lineNumber,
    })
  })
}
