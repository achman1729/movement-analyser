/**
 * Purpose: Stands in for the video player when a past set is opened, because its video isn't kept.
 * How it works: It only remembers a moment, and says so when that changes, like a paused video does
 * when you move it. It never plays, so there are never new pictures to report.
 */
import type { Player } from './followVideo'

export class StillPlayer extends EventTarget implements Player {
  private moment = 0

  get currentTime() {
    return this.moment
  }

  set currentTime(time: number) {
    this.moment = time
    this.dispatchEvent(new Event('seeked'))
  }

  requestVideoFrameCallback = () => 0

  cancelVideoFrameCallback = () => {}
}
