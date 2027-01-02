/**
 * Purpose: Browser tests for the page, and for the parts that need a real browser: loading the
 * model, reading the video and drawing the skeleton.
 * How it works: Playwright uses the app like a person would, with two short clips. They show a drawn
 * figure, not a real person, so they can safely be in a public project.
 * Runs with `pnpm test:playwright`.
 */
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, type Locator, type Page } from '@playwright/test'
import { labelsFromJson } from '../src/engine/labels'
import { KNEE_OFFSET } from '../src/engine/correctKnee'
import { recordingFromJson, type Recording } from '../src/engine/recording'
import { test } from './coverage'

/** One squat: 3 seconds at 30 frames per second, with the bottom at 1.5 seconds. */
const SQUAT = join(import.meta.dirname, 'drawn-squat-3s.mp4')
const FRAMES = 90
const BOTTOM = { time: 1.51, frame: 46, knee: 62 }

/** Half a second without the lower legs, then half a second with nobody, at 10 frames per second. */
const UPPER_BODY = join(import.meta.dirname, 'drawn-upper-body-1s.mp4')

const analyseButton = (page: Page) => page.getByRole('button', { name: 'Analyse' })

/** Opens the app, chooses a clip and the settings, and presses Analyse. */
async function startAnalysis(page: Page, clip: string, model: string, fps = '30') {
  await page.goto('/')
  await page.getByLabel('Video').setInputFiles(clip)
  await page.getByLabel('Model').selectOption(model)
  await page.getByLabel('Frames per second').selectOption(fps)
  await analyseButton(page).click()
}

/** Waits for the result or an error. An error fails the next line, which prints the app's message. */
async function waitForResult(page: Page) {
  const problem = page.getByRole('alert')
  const result = page.getByRole('heading', { name: 'Timing' })
  await expect(result.or(problem)).toBeVisible({ timeout: 150_000 })
  expect(await problem.allTextContents()).toEqual([])
}

/** Moves the video to a moment, in seconds. */
const jumpTo = (page: Page, time: number) =>
  page.locator('video').evaluate((video: HTMLVideoElement, to) => {
    video.currentTime = to
  }, time)

/** Clicks the chart at a share of its width, from 0 on the left to 1 on the right. */
async function clickChart(chart: Locator, share: number) {
  await chart.scrollIntoViewIfNeeded()
  // The horizontal lines behind the angles run from the start of the video to its end.
  const line = await chart.locator('.MuiChartsGrid-horizontalLine').first().boundingBox()
  if (!line) throw new Error('The chart is empty.')
  await chart.page().mouse.click(line.x + share * line.width, line.y - 40)
}

/** Presses a point of the frame to mark, given in its own 540 by 960 pixels, and drags it if asked. */
async function press(page: Page, x: number, y: number, dx = 0, dy = 0) {
  const box = await page.getByRole('img', { name: 'Frame to measure' }).boundingBox()
  if (!box) throw new Error('There is no picture to measure.')
  const scale = box.width / 540
  await page.mouse.move(box.x + x * scale, box.y + y * scale)
  await page.mouse.down()
  if (dx || dy) await page.mouse.move(box.x + (x + dx) * scale, box.y + (y + dy) * scale)
  await page.mouse.up()
}

/** Plays for a second, then pauses. Notes each frame number on the page, and where the video stopped. */
const replay = (page: Page) =>
  page.locator('video').evaluate(async (video: HTMLVideoElement) => {
    const shown: number[] = []
    const watcher = new MutationObserver(() => {
      const frame = Number(/Frame (\d+) of/.exec(document.body.innerText)?.[1])
      if (frame !== shown.at(-1)) shown.push(frame)
    })
    watcher.observe(document.body, { subtree: true, characterData: true, childList: true })
    const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
    await video.play()
    await wait(1000)
    video.pause()
    await wait(300)
    watcher.disconnect()
    return { shown, time: video.currentTime }
  })

/** An empty canvas holds only zeros, so any other number means something was drawn. */
const isDrawn = (page: Page) =>
  page.locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
    const pixels = canvas.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height)
    return pixels?.data.some((value) => value > 0)
  })

test('analyses a clip, replays it with the skeleton and saves the joints', async ({ page }) => {
  await startAnalysis(page, SQUAT, 'full')
  await waitForResult(page)
  // The fast way: the browser unpacks the video itself.
  await expect(page.getByRole('row', { name: 'Reading the video' })).toContainText('in one go')
  await expect(page.getByRole('row', { name: 'Frames read' })).toContainText(`${FRAMES}`)
  await expect(page.getByRole('row', { name: 'Person found in' })).toContainText(`${FRAMES} frames`)
  await expect(page.getByRole('heading', { name: '1 rep', exact: true })).toBeVisible()

  // Jump to the bottom of the squat.
  await jumpTo(page, BOTTOM.time)
  await expect(page.getByText(`Frame ${BOTTOM.frame} of ${FRAMES}`)).toBeVisible()
  expect(await isDrawn(page), 'skeleton drawn over the video').toBe(true)
  const angles = await page.getByText('Near side').textContent()
  const knee = Number(/knee (\d+)°/.exec(angles ?? '')?.[1])
  // The app corrects what the model gets wrong on real people. A drawing doesn't need that.
  expect(Math.abs(knee + KNEE_OFFSET - BOTTOM.knee)).toBeLessThan(5)

  // The chart shows the same angle there, and a click takes the video to another moment.
  const chart = page.getByRole('region', { name: 'Angles' })
  await clickChart(chart, 0.2)
  await expect(page.getByText(`Frame ${BOTTOM.frame} of`)).toBeHidden()
  const early = await page.locator('video').evaluate((video: HTMLVideoElement) => video.currentTime)
  expect(Math.abs(early - 0.2 * 3)).toBeLessThan(0.1)
  await expect(page.getByRole('tooltip')).toContainText('Knee')

  // The skeleton follows the replay: frame after frame while it plays, and the right one on pause.
  await jumpTo(page, 0)
  await expect(page.getByText(`Frame 1 of ${FRAMES}`)).toBeVisible()
  const { shown, time } = await replay(page)
  expect(shown.length, 'frames shown while playing').toBeGreaterThan(5)
  expect(shown, 'frames in order').toEqual(shown.toSorted((a, b) => a - b))
  expect(await isDrawn(page), 'skeleton after playing').toBe(true)
  // The browser can stop between two pictures, so allow one frame of difference.
  expect(Math.abs(shown[shown.length - 1] - (time * 30 + 1))).toBeLessThan(2)

  // Pressing a rep takes the video to its bottom, and the slider can move it frame by frame.
  const reps = page.getByRole('region', { name: 'Reps' })
  await expect(reps.getByRole('row', { name: 'Rep 1' })).toContainText(/\d° below.*\d s/)
  await reps.getByRole('button', { name: 'Rep 1' }).click()
  const slider = reps.getByRole('slider', { name: 'Moment in the video' })
  await expect(slider).toHaveAttribute('aria-valuetext', '1.5 seconds')
  const atBottom = Number(await slider.inputValue())
  await slider.press('ArrowRight')
  await expect(page.getByText(`Frame ${atBottom + 2} of`)).toBeVisible()

  // A good video has no warnings.
  await expect(page.getByRole('note')).toHaveCount(0)

  // The checks point out the heel that the drawing lifts, and take the video there.
  const checks = page.getByRole('region', { name: 'Form checks' })
  await expect(checks).toContainText('1 below parallel')
  await checks.getByRole('button', { name: 'Heels lifting in rep 1' }).click()
  await expect(page.getByText(`Frame ${atBottom + 2} of`)).toBeHidden()
  const bar = checks.getByRole('checkbox', { name: /Bar on my back/ })
  await bar.check()
  await bar.uncheck()

  // This video as a mobility check: it becomes your own depth, until you delete it.
  const depth = page.getByRole('region', { name: 'My depth' })
  const judgedBy = depth.getByLabel('Judge my squats by')
  await expect(judgedBy).toHaveValue('chair')
  await depth.getByRole('button', { name: 'Use this video as my mobility check' }).click()
  await expect(depth).toContainText(/went down to \d° below level/)
  await expect(depth).toContainText('Film 3 squats')
  await expect(judgedBy).toHaveValue('own')
  await depth.getByRole('button', { name: 'Delete my depth' }).click()
  await expect(judgedBy).toHaveValue('chair')
  await judgedBy.selectOption('deep')
  await expect(checks).not.toContainText('Above your depth')

  // Save the joints and open the file the way the app would.
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save joints as JSON' }).click()
  const file = await download
  expect(file.suggestedFilename()).toBe('drawn-squat-3s.json')
  const { frames, ...details } = recordingFromJson(await readFile(await file.path(), 'utf8'))
  expect(details).toEqual({
    clip: 'drawn-squat-3s.mp4',
    exercise: 'squat',
    view: 'side',
    model: 'mediapipe-full',
    fps: 30,
    width: 540,
    height: 960,
  })
  expect(frames).toHaveLength(FRAMES)
  // The line of the back has 21 points. The figure faces right, so it ends to the left of the hip.
  const bottom = frames[BOTTOM.frame - 1]
  expect(bottom?.back?.filter((point) => point !== null).length).toBeGreaterThan(15)
  expect(bottom?.back?.at(-1)?.x).toBeLessThan(bottom?.rightHip?.x ?? 0)
})

test('also finds every frame in a browser that cannot decode videos itself', async ({ page }) => {
  await page.addInitScript(() => Reflect.deleteProperty(globalThis, 'VideoDecoder'))
  await startAnalysis(page, SQUAT, 'lite')
  await waitForResult(page)
  const reading = page.getByRole('row', { name: 'Reading the video' })
  await expect(reading).toContainText('jumping to each')
  await expect(page.getByRole('row', { name: 'Person found in' })).toContainText(`${FRAMES} frames`)
})

test('carries on where it was when the browser takes the worker away', async ({ page }) => {
  // Keep hold of the workers, to stop one halfway like a phone does when it needs the memory.
  await page.addInitScript(() => {
    const workers: Worker[] = []
    const RealWorker = Worker
    globalThis.Worker = class extends RealWorker {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options)
        workers.push(this)
      }
    }
    Object.assign(globalThis, {
      stopWorker: () => {
        workers[0].terminate()
        workers[0].dispatchEvent(new ErrorEvent('error', { message: 'taken away' }))
      },
    })
  })
  await startAnalysis(page, SQUAT, 'lite')
  await expect(page.getByText(/\b[1-9]\d? of 90/)).toBeVisible({ timeout: 60_000 })
  await page.evaluate('stopWorker()')
  await waitForResult(page)
  await expect(page.getByRole('row', { name: 'Interrupted' })).toContainText('1×')
  await expect(page.getByRole('row', { name: 'Frames read' })).toContainText(`${FRAMES}`)
  await expect(page.getByRole('row', { name: 'Person found in' })).toContainText(`${FRAMES} frames`)
})

test('keeps your choices after a refresh, until the tab closes', async ({ page, context }) => {
  await page.goto('/')
  await page.getByLabel('Video').setInputFiles(SQUAT)
  await expect(analyseButton(page)).toBeEnabled()
  // Changing a setting leaves the video alone.
  await page.getByLabel('Model').selectOption('lite')
  await page.getByLabel('Frames per second').selectOption('60')
  await page.getByLabel('Camera view').selectOption('front')
  await expect(analyseButton(page)).toBeEnabled()

  await page.reload()
  await expect(analyseButton(page)).toBeEnabled()
  await expect(page.getByLabel('Video')).toHaveValue(/drawn-squat-3s\.mp4$/)
  await expect(page.getByLabel('Model')).toHaveValue('lite')
  await expect(page.getByLabel('Frames per second')).toHaveValue('60')
  await expect(page.getByLabel('Camera view')).toHaveValue('front')

  // Another tab starts empty.
  const other = await context.newPage()
  await other.goto('/')
  await expect(other.getByLabel('Video')).toBeEnabled()
  await expect(other.getByLabel('Video')).toHaveValue('')
  await expect(other.getByLabel('Model')).toHaveValue('full')
})

test('shows how to film until there is a video', async ({ page }) => {
  await page.goto('/')
  const guide = page.getByRole('region', { name: 'How to film your set' })
  await expect(guide.getByText('Film straight from the side')).toBeVisible()
  await page.getByLabel('Video').setInputFiles(SQUAT)
  await expect(guide).toBeHidden()
  await page.getByRole('button', { name: 'Remove' }).click()
  await expect(guide).toBeVisible()
})

test('keeps the sets you analysed, and opens them without the video', async ({ page }) => {
  await startAnalysis(page, SQUAT, 'lite', '30')
  await waitForResult(page)
  await expect(page.getByText('This set is in your past sets')).toBeVisible()
  await page.getByRole('button', { name: 'Remove' }).click()

  const open = page.getByRole('region', { name: 'Past sets' }).getByRole('button')
  await open.click()
  await expect(page.getByRole('heading', { name: 'drawn-squat-3s.mp4' })).toBeVisible()
  await page.getByRole('button', { name: 'Rep 1', exact: true }).click()
  await expect(page.getByText(/Frame 4\d of 90/)).toBeVisible()
  expect(await isDrawn(page)).toBe(true)

  // It's still there after a refresh, until you delete it.
  await page.reload()
  await open.click()
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await open.click()
  await page.getByRole('button', { name: 'Delete this set' }).click()
  await expect(page.getByText('Choose a video of a set to start.')).toBeVisible()
  await expect(open).toBeHidden()
})

/** Saves the picture of the deepest squat, and returns its size in bytes. */
async function savePicture(page: Page) {
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save a picture of the deepest one' }).click()
  const file = await download
  expect(file.suggestedFilename()).toBe('drawn-squat-3s-depth.jpg')
  return (await readFile(await file.path())).length
}

test('says whether a lift was deep enough, with a picture', async ({ page }) => {
  await startAnalysis(page, SQUAT, 'lite')
  await waitForResult(page)
  const card = page.getByRole('region', { name: 'Was it deep enough?' })
  await card.getByRole('button', { name: /: Rep 1$/ }).click()
  await expect(page.getByText(/Frame 4\d of 90/)).toBeVisible()
  const withVideo = await savePicture(page)

  // A past set has no video, so its picture has a plain background.
  await page.getByRole('button', { name: 'Remove' }).click()
  await page.getByRole('region', { name: 'Past sets' }).getByRole('button').click()
  expect(await savePicture(page)).not.toBe(withVideo)
})

/** Puts sets in the browser's storage, as if they were analysed before, and opens the first one. */
async function openPastSet(page: Page, sets: Recording[]) {
  await page.goto('/')
  await expect(page.getByLabel('Video')).toBeEnabled()
  await page.evaluate(async (recordings) => {
    const database = await new Promise<IDBDatabase>((resolve) => {
      const opening = indexedDB.open('movement-analyser')
      opening.onsuccess = () => resolve(opening.result)
    })
    const change = database.transaction('past-sets', 'readwrite')
    // The list shows the newest first.
    recordings.forEach((recording, index) =>
      change.objectStore('past-sets').put(recording, [1000 - index, recording.clip]),
    )
    await new Promise((resolve) => (change.oncomplete = resolve))
    database.close()
  }, sets)
  await page.reload()
  await page.getByRole('region', { name: 'Past sets' }).getByRole('button').first().click()
}

/** The joints of the drawn squat. */
const drawnSquat = async () =>
  recordingFromJson(
    await readFile(join(import.meta.dirname, '../fixtures/drawn-squat-3s.json'), 'utf8'),
  )

test('judges a clip that is cut short by its lowest moment', async ({ page }) => {
  const squat = await drawnSquat()
  await openPastSet(page, [{ ...squat, view: 'side', frames: squat.frames.slice(35, 60) }])
  const card = page.getByRole('region', { name: 'Was it deep enough?' })
  await expect(card.getByText('This video shows no whole squat')).toBeVisible()
  await card.getByRole('button', { name: /: Lowest moment$/ }).click()
  await expect(page.getByText(/Frame 1\d of 25/)).toBeVisible()
})

test('follows the bar', async ({ page }) => {
  await startAnalysis(page, SQUAT, 'lite')
  await waitForResult(page)
  const card = page.getByRole('region', { name: 'Bar path' })
  const rep = card.getByRole('listitem')
  const mark = card.getByRole('button', { name: 'Mark the plate' })
  const keep = page.getByRole('button', { name: 'Follow this plate' })

  // Opening it by mistake changes nothing, and a wall can't be followed.
  await mark.click()
  await page.getByRole('button', { name: 'Cancel' }).click()
  await mark.click()
  await press(page, 60, 200)
  await press(page, 64, 200)
  await expect(page.getByRole('button', { name: 'Too close together' })).toBeDisabled()
  await press(page, 64, 200, 40, 0)
  await keep.click()
  await expect(card.getByRole('alert')).toContainText('nothing to follow')

  // The drawn lifter has no bar, but any round patch will do, such as the head.
  const squat = await drawnSquat()
  const ear = squat.frames[0]!.leftEar!
  const markHead = async () => {
    await mark.click()
    await press(page, ear.x, ear.y)
    await press(page, ear.x + 40, ear.y)
  }

  // Stop it as soon as it starts.
  await markHead()
  await page.evaluate(() => {
    new MutationObserver((_changes, observer) => {
      const stop = [...document.querySelectorAll('button')].find((b) => b.textContent === 'Stop')
      if (stop) observer.disconnect()
      stop?.click()
    }).observe(document.body, { childList: true, subtree: true })
  })
  await keep.click()
  await expect(mark).toBeVisible()
  await expect(rep).toHaveCount(0)

  await markHead()
  await keep.click()
  await expect(rep).toHaveText([/^Rep 1\d+ cm (forward|back)$/], { timeout: 30_000 })
  await expect(page.getByRole('checkbox', { name: /Bar on my back/ })).toBeDisabled()
  await rep.getByRole('button').click()

  // The path is the ear's, also in the set as it was kept.
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save joints as JSON' }).click()
  const { bar, frames } = recordingFromJson(await readFile(await (await download).path(), 'utf8'))
  const offsets = bar!.points.flatMap((point, i) => {
    const joint = frames[i]?.leftEar
    return point && joint ? [Math.hypot(point.x - joint.x, point.y - joint.y)] : []
  })
  expect(offsets.length).toBeGreaterThan(40)
  expect(Math.max(...offsets)).toBeLessThan(25)
  await page.getByRole('button', { name: 'Remove' }).click()
  await page.getByRole('region', { name: 'Past sets' }).getByRole('button').first().click()
  await expect(rep).toHaveText([/^Rep 1\d+ cm (forward|back)$/])
  await expect(card.getByRole('button', { name: 'Mark the plate' })).toHaveCount(0)
})

test('lays the first rep over the last', async ({ page }) => {
  const squat = await drawnSquat()
  await openPastSet(page, [{ ...squat, view: 'side', frames: [...squat.frames, ...squat.frames] }])
  const card = page.getByRole('region', { name: 'First and last rep' })
  const lines = card
    .getByRole('img', { name: 'Rep 1 and Rep 2 on top of each other' })
    .locator('path')
  await expect(lines).toHaveCount(2)
  const atBottom = await lines.first().getAttribute('d')
  // The same squat twice, so the figures match.
  await expect(lines.last()).toHaveAttribute('d', atBottom!)
  await card.getByRole('slider', { name: 'Moment in the rep' }).press('Home')
  await expect(lines.first()).not.toHaveAttribute('d', atBottom!)
  await expect(card.getByText('Nothing clearly changed.')).toBeVisible()
})

test('compares two sets', async ({ page }) => {
  const squat = { ...(await drawnSquat()), view: 'side' as const }
  await openPastSet(page, [
    squat,
    { ...squat, clip: 'last week.mp4' },
    { ...squat, clip: 'from the front.mp4', view: 'front' },
  ])
  const compare = page.getByRole('region', { name: 'Compare two sets' })
  const other = compare.getByLabel('Compare this set with')
  // Not with itself.
  await expect(other.getByRole('option')).toHaveCount(3)
  await other.selectOption({ index: 1 })
  await expect(compare.getByText('Nothing clearly changed.')).toBeVisible()
  await expect(compare.getByRole('row', { name: /Torso lean/ })).toContainText('about the same')
  await other.selectOption({ index: 2 })
  await expect(compare.getByText('That set has no squats seen from the side.')).toBeVisible()
  await other.selectOption({ index: 0 })
  await expect(compare.getByText('That set has no squats')).toBeHidden()
})

test('removes the video', async ({ page }) => {
  await page.goto('/')
  const remove = page.getByRole('button', { name: 'Remove' })
  await expect(remove).toBeHidden()

  /** An empty page, ready for another video. */
  async function expectEmpty() {
    await expect(page.getByLabel('Video')).toBeEnabled()
    await expect(page.getByLabel('Video')).toHaveValue('')
    await expect(page.locator('video')).toBeHidden()
    await expect(analyseButton(page)).toBeDisabled()
  }

  /** Chooses the clip and takes it away again. */
  async function chooseAndRemove() {
    await page.getByLabel('Video').setInputFiles(SQUAT)
    await expect(analyseButton(page)).toBeEnabled()
    await remove.click()
    await expectEmpty()
  }
  await chooseAndRemove()
  // A refresh doesn't bring it back.
  await page.reload()
  await expectEmpty()
  // The same clip can be chosen again. Chrome also forgets which code ran before a refresh.
  await chooseAndRemove()
})

test('labels the reps of a clip', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Video').setInputFiles(SQUAT)
  const press = (name: string) => page.getByRole('button', { name, exact: true }).click()
  const reps = page.getByRole('list', { name: 'Reps' }).getByRole('listitem')
  await press('Label this clip')
  await expect(page.getByRole('button', { name: 'Save labels as JSON' })).toBeDisabled()
  await press('Deep enough')

  // The label is still there after a refresh.
  await page.reload()
  await press('Label this clip')
  await expect(reps).toHaveText([/Rep 1.*Deep enough/])

  // The step buttons move one frame, and stop at the start.
  await press('Frame forward')
  await expect(page.getByText(/^0\.0[34] s$/)).toBeVisible()
  await press('Frame back')
  await press('Frame back')
  await expect(page.getByText(/^0\.0[01] s$/)).toBeVisible()

  // Another rep, and a change of mind about it.
  await jumpTo(page, BOTTOM.time)
  await expect(page.getByText(/^1\.5[01] s$/)).toBeVisible()
  await press('Deep enough')
  await press('Too shallow')
  await expect(reps).toHaveText([/Rep 1.*Deep enough/, /Rep 2.*Too shallow/])
  await press('Close enough')

  // The first one was a mistake.
  await press('Delete rep 1')
  await expect(reps).toHaveText([/Rep 1.*Close enough/])
  await jumpTo(page, 0)
  await expect(page.getByText(/^0\.00 s$/)).toBeVisible()
  await reps.getByRole('button').first().click()
  await expect(page.getByText(/^1\.5[01] s$/)).toBeVisible()

  const download = page.waitForEvent('download')
  await press('Save labels as JSON')
  const file = await download
  expect(file.suggestedFilename()).toBe('drawn-squat-3s.labels.json')
  const [rep] = labelsFromJson(await readFile(await file.path(), 'utf8')).reps
  expect(rep.depth).toBe('close')
  expect(Math.abs(rep.time - BOTTOM.time)).toBeLessThan(0.03)
})

test('measures the knee by hand', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Video').setInputFiles(SQUAT)
  await page.getByRole('button', { name: 'Label this clip' }).click()
  await jumpTo(page, BOTTOM.time)
  await expect(page.getByText(/^1\.5[01] s$/)).toBeVisible()

  const measure = page.getByRole('button', { name: 'Measure the knee' })
  const picture = page.getByRole('img', { name: 'Frame to measure' })
  const knees = page.getByRole('list', { name: 'Knees' }).getByRole('listitem')

  // Opening it by mistake changes nothing.
  await measure.click()
  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(picture).toBeHidden()

  // Two arms at a right angle. Then the ankle moves, pressed from a distance.
  await measure.click()
  await expect(page.getByRole('status')).toContainText('Press the hip')
  await press(page, 150, 600)
  await press(page, 350, 600)
  await expect(page.getByRole('status')).toContainText('Press the ankle bone')
  await press(page, 350, 800)
  await expect(page.getByRole('button', { name: 'Keep 90°' })).toBeVisible()
  await press(page, 400, 850, -200, 0)
  await page.getByRole('button', { name: 'Keep 45°' }).click()
  await expect(picture).toBeHidden()
  await expect(knees).toHaveText([/Knee 1 · 1\.5[01] s45°/])

  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save labels as JSON' }).click()
  const text = await readFile(await (await download).path(), 'utf8')
  const [{ hip, knee, ankle }] = labelsFromJson(text).knees
  for (const [point, x, y] of [
    [hip, 150, 600],
    [knee, 350, 600],
    [ankle, 150, 800],
  ] as const) {
    expect(Math.hypot(point.x - x, point.y - y)).toBeLessThan(2)
  }

  await page.getByRole('button', { name: 'Delete knee 1' }).click()
  await expect(knees).toHaveCount(0)
})

test('says what it cannot see', async ({ page }) => {
  // Someone who did the mobility check some other day.
  const mobility = { thigh: 20, squats: 3, spread: 2, heelsUp: 0, date: '2027-01-01' }
  await page.addInitScript(
    (kept) => localStorage.setItem('mobility', kept),
    JSON.stringify(mobility),
  )
  await startAnalysis(page, UPPER_BODY, 'lite')
  await waitForResult(page)
  await expect(page.getByText('many were read twice')).toBeVisible()
  await expect(page.getByRole('heading', { name: '0 reps' })).toBeVisible()
  await expect(page.getByRole('note')).toContainText('ankle, heel, toe')
  await expect(page.getByText('from 25° above level')).toBeVisible()
  await expect(page.getByLabel('Judge my squats by')).toHaveValue('own')

  await jumpTo(page, 0.2)
  await expect(page.getByText('knee not visible')).toBeVisible()
  await jumpTo(page, 0.95)
  await expect(page.getByText('No person found in this frame.')).toBeVisible()
  expect(await isDrawn(page), 'skeleton without a person').toBe(false)

  // The chart says what is missing too.
  await clickChart(page.getByRole('region', { name: 'Angles' }), 0.2)
  await expect(page.getByRole('tooltip')).toContainText('not visible')
})

test('suggests 30 frames per second for a clip that has no more', async ({ page }) => {
  await startAnalysis(page, UPPER_BODY, 'lite', '60')
  await waitForResult(page)
  await expect(page.getByText('Choose 30 for it next time.')).toBeVisible()
})

test('can be cancelled and started again', async ({ page }) => {
  const progress = page.getByRole('progressbar')
  await startAnalysis(page, SQUAT, 'lite')
  await expect(progress).toBeVisible({ timeout: 60_000 })
  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(progress).toBeHidden()
  await expect(page.getByRole('alert')).toBeHidden()

  // A second run has to start with a fresh worker, so check that it gets going again.
  await analyseButton(page).click()
  await expect(progress).toBeVisible({ timeout: 60_000 })
})

test('says so when the model is missing', async ({ page }) => {
  await page.route('**/models/*', (route) => route.fulfill({ status: 404 }))
  await startAnalysis(page, SQUAT, 'full')
  await expect(page.getByRole('alert')).toContainText('Run "pnpm models"')
  await expect(analyseButton(page)).toBeEnabled()
})

test('takes another clip after one it cannot play', async ({ page }) => {
  await page.goto('/')
  const buffer = Buffer.from('This is not a video.')
  const broken = { name: 'broken.mp4', mimeType: 'video/mp4', buffer }
  await page.getByLabel('Video').setInputFiles(broken)
  await expect(page.getByRole('alert')).toBeVisible()
  await page.getByLabel('Video').setInputFiles(SQUAT)
  await expect(page.getByRole('alert')).toBeHidden()
  await expect(analyseButton(page)).toBeEnabled()
})

test('keeps the clip when you close the file window without choosing', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Video').setInputFiles(SQUAT)
  await expect(analyseButton(page)).toBeEnabled()
  await page.getByLabel('Video').setInputFiles([])
  await expect(analyseButton(page)).toBeEnabled()
})

test.describe('says so when it cannot play a file', () => {
  /** A tenth of a second of silence: a sound file, so there is no picture. */
  const sound = Buffer.alloc(844)
  sound.write('RIFF', 0)
  sound.writeUInt32LE(836, 4)
  sound.write('WAVEfmt ', 8)
  sound.writeUInt32LE(16, 16)
  sound.writeUInt16LE(1, 20)
  sound.writeUInt16LE(1, 22)
  sound.writeUInt32LE(8000, 24)
  sound.writeUInt32LE(8000, 28)
  sound.writeUInt16LE(1, 32)
  sound.writeUInt16LE(8, 34)
  sound.write('data', 36)
  sound.writeUInt32LE(800, 40)
  sound.fill(128, 44)

  for (const [name, mimeType, buffer] of [
    ['broken.mp4', 'video/mp4', Buffer.from('This is not a video.')],
    ['sound.wav', 'audio/wav', sound],
  ] as const) {
    test(name, async ({ page }) => {
      await page.goto('/')
      await page.getByLabel('Video').setInputFiles({ name, mimeType, buffer })
      await expect(page.getByRole('alert')).toContainText("This browser can't play this video")
      await expect(analyseButton(page)).toBeDisabled()
    })
  }
})
