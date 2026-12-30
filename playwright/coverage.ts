/**
 * Purpose: Measures which code of the page the browser tests run, and fails them below 100%.
 * How it works: Chrome keeps track of the code it runs. After each test, that record goes into one
 * report. The report covers the files the unit tests leave out, because those need a real browser
 * (vite.config.ts names them). So together the two kinds of tests cover the whole app.
 */
import { test as base } from '@playwright/test'
import { CoverageReport } from 'monocart-coverage-reports'

const report = new CoverageReport({
  name: 'Browser tests',
  outputDir: 'playwright/coverage',
  logging: 'error',
  // SonarQube reads the lcov file. The other two are for people.
  reports: ['v8', 'lcovonly', 'console-details'],
  entryFilter: (entry) => entry.url.includes('/assets/'),
  sourceFilter: (path) => path.startsWith('src/') && /\.tsx$|theme\.ts$/.test(path),
  // The browser sees files from the build folder. Name them from the project folder instead.
  sourcePath: (path) => path.replace(/^.*?(?=src\/)/, ''),
})

/** Playwright's own `test`, which now also records what each test runs. */
export const test = base.extend<{ coverage: void }>({
  coverage: [
    async ({ page, browserName }, use) => {
      // Only Chrome can tell which code ran, so in Safari's engine the tests just run.
      if (browserName !== 'chromium') return use()
      await page.coverage.startJSCoverage({ resetOnNavigation: false })
      await use()
      await report.add(await page.coverage.stopJSCoverage())
    },
    { auto: true },
  ],
})

/** Playwright runs this once before all tests. It throws away the previous report. */
export async function startCoverage() {
  await report.cleanCache()
  // Playwright runs what this gives back once all tests are done.
  return async () => {
    const results = await report.generate()
    const { statements, branches, functions, lines } = results?.summary ?? {}
    for (const part of [statements, branches, functions, lines]) {
      if (part?.pct !== 100) {
        throw new Error('The browser tests no longer cover all of the page. See the table above.')
      }
    }
  }
}

export default startCoverage
