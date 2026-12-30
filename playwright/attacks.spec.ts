/**
 * Purpose: Attacks the app with hostile files, to check that none of them can freeze it, run
 * something of their own or leave it waiting forever.
 * How it works: Each test makes a bad file out of the drawn clip, or from scratch, and uses it like
 * a person would. The app has to refuse it with a message and still work afterwards.
 * Runs with `pnpm test:playwright`.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, type Page } from '@playwright/test'
import { test } from './coverage'

const SQUAT = join(import.meta.dirname, 'drawn-squat-3s.mp4')
const UPPER_BODY = join(import.meta.dirname, 'drawn-upper-body-1s.mp4')

const analyseButton = (page: Page) => page.getByRole('button', { name: 'Analyse' })

/** Opens the app and chooses a file with these contents. */
async function chooseFile(page: Page, buffer: Buffer, name = 'hostile.mp4') {
  await page.goto('/')
  await page.getByLabel('Model').selectOption('lite')
  await page.getByLabel('Video').setInputFiles({ name, mimeType: 'video/mp4', buffer })
}

/** The app should still take a normal clip and get going with it. */
async function expectStillWorks(page: Page) {
  await page.getByLabel('Video').setInputFiles(UPPER_BODY)
  await expect(page.getByRole('alert')).toBeHidden()
  await analyseButton(page).click()
  await expect(page.getByRole('heading', { name: 'Timing' })).toBeVisible({ timeout: 60_000 })
}

/** The clip, changed to say that each of its 90 pictures stays on screen for almost an hour. */
function daysLong(): Buffer {
  const file = readFileSync(SQUAT)
  /** Writes a number at a distance from the name of a part of the file. */
  const write = (part: string, distance: number, value: number) =>
    file.writeUInt32BE(value, file.indexOf(part) + distance)
  const longest = 0xfffffff0
  write('mvhd', 20, longest)
  write('tkhd', 24, longest)
  write('elst', 12, longest)
  write('mdhd', 20, longest)
  write('stts', 16, Math.floor(longest / 90))
  return file
}

/** The clip with a wrong byte here and there in its pictures. It opens, but can't be played. */
function damaged(): Buffer {
  const file = readFileSync(SQUAT)
  for (let i = file.indexOf('mdat') + 4000; i < file.length; i += 97) file[i] ^= 0xff
  return file
}

test('refuses a video that claims to last for days', async ({ page }) => {
  await chooseFile(page, daysLong())
  await analyseButton(page).click()
  await expect(page.getByRole('alert')).toContainText('longer than 10 minutes')
  await expectStillWorks(page)
})

test('does not wait forever for damaged pictures', async ({ page, browserName }) => {
  await chooseFile(page, damaged())
  await analyseButton(page).click()
  const problem = page.getByRole('alert')
  const result = page.getByRole('heading', { name: 'Timing' })
  await expect(problem.or(result)).toBeVisible({ timeout: 60_000 })
  // Safari shows damaged pictures as well as it can. Chrome gives up on them.
  if (browserName === 'chromium') await expect(problem).toContainText('This video is damaged')
  await expectStillWorks(page)
})

test.describe('never runs a script', () => {
  // Every script below would leave this mark on the page.
  const script = 'top.document.title = "hacked"'
  const expectNotHacked = (page: Page) => expect(page).toHaveTitle('Movement analyser')

  for (const [kind, text] of [
    ['a web page', `<!doctype html><script>${script}</script>`],
    ['a drawing', `<svg xmlns="http://www.w3.org/2000/svg" onload='${script}'/>`],
  ]) {
    test(`in ${kind} that pretends to be a video`, async ({ page }) => {
      await chooseFile(page, Buffer.from(text))
      await expect(page.getByRole('alert')).toContainText("can't play this video")
      await expect(analyseButton(page)).toBeDisabled()
      await expectNotHacked(page)
    })
  }

  test('in the name of a file', async ({ page }) => {
    await chooseFile(page, readFileSync(UPPER_BODY), `<img src=x onerror='${script}'>.mp4`)
    await analyseButton(page).click()
    await expect(page.getByRole('heading', { name: 'Timing' })).toBeVisible({ timeout: 60_000 })
    await expect(page.locator('img')).toHaveCount(0)
    await expectNotHacked(page)

    // The saved file gets a harmless name too.
    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Save joints as JSON' }).click()
    expect((await download).suggestedFilename()).not.toMatch(/[<>/\\]/)
  })
})

test('says so when the model was swapped for something else', async ({ page }) => {
  await page.route('**/models/*', (route) =>
    route.fulfill({ contentType: 'application/octet-stream', body: Buffer.alloc(200_000, 7) }),
  )
  await chooseFile(page, readFileSync(UPPER_BODY))
  await analyseButton(page).click()
  await expect(page.getByRole('alert')).toBeVisible({ timeout: 60_000 })
  await page.unroute('**/models/*')
  await expectStillWorks(page)
})
