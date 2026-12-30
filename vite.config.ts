/**
 * Purpose: Settings for Vite, which runs and builds the app, and for Vitest, which runs the unit
 * tests.
 * How it works: `pnpm dev`, `pnpm build` and `pnpm test` all read this file. The browser tests have
 * their own settings, in the playwright folder.
 */
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Also listen on your local network, so you can open the dev server on your phone.
  server: { host: true },
  preview: { host: true },
  // Only the pose worker loads MediaPipe. Without this, Vite would discover it halfway through your
  // first analysis and reload the page.
  optimizeDeps: { include: ['@mediapipe/tasks-vision'] },
  // Unit tests sit next to the code they test. They run in Node, without a browser.
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
    // `pnpm test:coverage` shows which lines the unit tests run, saves that for SonarQube, and fails
    // below 100%. The page itself needs a real browser, so the Playwright tests cover those files.
    coverage: {
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'src/ui/theme.ts'],
      thresholds: { 100: true },
      reporter: ['text', 'lcovonly'],
    },
  },
})
