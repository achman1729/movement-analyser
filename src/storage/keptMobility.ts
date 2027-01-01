/**
 * Purpose: Keeps the result of your mobility check on this device, so every later set can use it.
 * How it works: It uses localStorage, which stays until you clear the browser's data. A browser that
 * blocks storage gives an error instead. Then the result is gone after a refresh.
 */
import type { Mobility } from '../engine/mobility'

/** The name under which it's stored. */
const STORED_AS = 'mobility'

/** Keeps a result instead of the one before, or forgets it. */
export function keepMobility(mobility: Mobility | null): void {
  try {
    if (mobility) localStorage.setItem(STORED_AS, JSON.stringify(mobility))
    else localStorage.removeItem(STORED_AS)
  } catch {
    // Nothing to do: it still works until the next refresh.
  }
}

/** The result from before, or null. Anything that isn't a result counts as none. */
export function keptMobility(): Mobility | null {
  try {
    const mobility = JSON.parse(localStorage.getItem(STORED_AS) ?? 'null') as Mobility | null
    return Number.isFinite(mobility?.thigh) ? mobility : null
  } catch {
    return null
  }
}
