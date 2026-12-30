/**
 * Purpose: Remembers a setting, such as the model, while its tab is open.
 * How it works: It uses sessionStorage, which survives a refresh and is wiped when the tab closes.
 * A browser that blocks storage gives an error instead. Then the app just doesn't remember.
 */

import { log } from '../log/log'

/** Remembers what was chosen for a setting. */
export function keepSetting(name: string, value: string | number): void {
  try {
    sessionStorage.setItem(name, String(value))
  } catch (error) {
    // The setting still works until the next refresh.
    log.warn('setting not kept', error, { setting: name })
  }
}

/** What was chosen before the refresh, or the standard value if that's nothing we know. */
export function keptSetting<Value extends string | number>(
  name: string,
  choices: readonly (readonly [value: Value, text: string])[],
  standard: Value,
): Value {
  try {
    const kept = sessionStorage.getItem(name)
    const choice = choices.find(([value]) => String(value) === kept)
    return choice ? choice[0] : standard
  } catch (error) {
    log.warn('setting not read', error, { setting: name })
    return standard
  }
}
