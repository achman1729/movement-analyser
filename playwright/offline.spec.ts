/**
 * Purpose: Browser test for using the app without internet.
 * How it works: It analyses a clip once with internet, so the browser keeps the page and the model
 * (vite.config.ts says how). Then it turns the internet off and does everything again.
 * Runs with `pnpm test:playwright`.
 */
import { join } from 'node:path'
import { expect, type Page } from '@playwright/test'
import { test } from './coverage'

const SQUAT = join(import.meta.dirname, 'drawn-squat-3s.mp4')

test.use({ serviceWorkers: 'allow' })

/** Analyses the video that is on the page, and waits for the result. */
async function analyse(page: Page) {
  await page.getByRole('button', { name: 'Analyse' }).click()
  const problem = page.getByRole('alert')
  const result = page.getByRole('heading', { name: 'Timing' })
  await expect(result.or(problem)).toBeVisible({ timeout: 150_000 })
  expect(await problem.allTextContents()).toEqual([])
}

test('opens, analyses and shows past sets without internet', async ({ page, context }) => {
  await page.goto('/')
  // Wait until this page's files come through the service worker.
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
    while (!navigator.serviceWorker.controller) await new Promise((done) => setTimeout(done, 50))
  })
  await page.getByLabel('Video').setInputFiles(SQUAT)
  await page.getByLabel('Model').selectOption('lite')
  await analyse(page)

  await context.setOffline(true)
  // Make sure the server really can't be reached: this model wasn't used, so it wasn't kept.
  const heavy = page.evaluate(() => fetch('/models/pose_landmarker_heavy.task'))
  await expect(heavy).rejects.toThrow('Failed to fetch')
  await page.reload()
  await analyse(page)
  await page.getByRole('button', { name: 'Remove' }).click()
  const sets = page.getByRole('region', { name: 'Past sets' }).getByRole('button')
  await expect(sets).toHaveCount(2)
  await sets.first().click()
  await expect(page.getByRole('heading', { name: '1 rep', exact: true })).toBeVisible()
})
