/**
 * Purpose: Settings for Vite, which runs and builds the app, and for Vitest, which runs the unit
 * tests.
 * How it works: `pnpm dev`, `pnpm build` and `pnpm test` all read this file. The browser tests have
 * their own settings, in the playwright folder.
 */
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

/**
 * Lets you install the app and open it without internet. The browser keeps the page itself as soon
 * as you've visited it. The pose models and their runtime are large, so each is kept the first time
 * it's used. With internet, the browser still asks for a newer one.
 */
const offline = VitePWA({
  // A new version waits until the app is closed, so it never interrupts an analysis.
  registerType: 'prompt',
  injectRegister: 'script-defer',
  manifest: {
    name: 'Movement analyser',
    short_name: 'Movement',
    description: 'Finds your joints in a video of a set, and measures every rep.',
    display: 'standalone',
    theme_color: '#ffffff',
    background_color: '#ffffff',
    icons: [
      { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  },
  workbox: {
    globPatterns: ['**/*.{html,js,css,svg,png}'],
    globIgnores: ['models/**', 'wasm/**'],
    // In bytes, per file. The build for the browser tests is readable, which makes it ten times larger.
    maximumFileSizeToCacheInBytes: 10_000_000,
    // Without this, the very first analysis would go past the service worker and not be kept.
    clientsClaim: true,
    runtimeCaching: [
      {
        urlPattern: /\/(models|wasm)\//,
        handler: 'NetworkFirst',
        // In a gym with a bad connection, take the kept one after 5 seconds without an answer.
        options: { cacheName: 'pose-models', networkTimeoutSeconds: 5 },
      },
    ],
  },
})

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), offline],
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
