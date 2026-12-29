/**
 * Purpose: Turns anything that went wrong into text for the page.
 * How it works: JavaScript can throw any value, not only errors, so this handles both.
 */
export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
