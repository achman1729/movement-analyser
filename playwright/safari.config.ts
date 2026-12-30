/**
 * Purpose: Runs the browser tests in WebKit, the engine inside Safari.
 * How it works: `pnpm test:safari` uses the settings of playwright.config.ts with another browser.
 * It measures no coverage, because only Chrome can.
 */
import { defineConfig, devices } from '@playwright/test'
import chrome from './playwright.config'

export default defineConfig({
  ...chrome,
  globalSetup: undefined,
  projects: [{ name: 'safari', use: devices['Desktop Safari'] }],
})
