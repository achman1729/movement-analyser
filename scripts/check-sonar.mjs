/**
 * Purpose: Fails the checks on GitHub when SonarQube finds a serious issue, and lets smaller ones
 * pass.
 * How it works: It runs right after the scan. It waits until SonarQube has worked through the
 * report, asks for the open issues, and stops with an error if one is critical or high, or worse.
 */
import { readFileSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'

// SonarQube rates an issue twice: with its older names, and with the newer ones the website shows.
const SERIOUS = new Set(['BLOCKER', 'CRITICAL', 'HIGH'])
const MAX_WAIT_MS = 5 * 60 * 1000
const PAGE_SIZE = 500

/** Asks SonarQube something and returns its answer. */
async function ask(server, path, params) {
  const response = await fetch(`${server}/api/${path}?${new URLSearchParams(params)}`, {
    headers: { Authorization: `Bearer ${process.env.SONAR_TOKEN}` },
  })
  if (!response.ok) throw new Error(`SonarQube answered ${response.status} to ${path}.`)
  return response.json()
}

/** Waits until SonarQube has worked through the report. */
async function waitForReport(server, id) {
  const end = Date.now() + MAX_WAIT_MS
  while (Date.now() < end) {
    const { task } = await ask(server, 'ce/task', { id })
    if (task.status === 'SUCCESS') return
    if (task.status !== 'PENDING' && task.status !== 'IN_PROGRESS') {
      throw new Error(`SonarQube could not work through the report: ${task.status}.`)
    }
    await sleep(3000)
  }
  throw new Error('SonarQube took too long to work through the report.')
}

/** All open issues of this pull request, or of the release branch after a push. */
async function openIssues(server, project) {
  const pullRequest = process.env.PULL_REQUEST
  const where = pullRequest ? { pullRequest } : { branch: process.env.GITHUB_REF_NAME }
  const issues = []
  for (let page = 1; ; page++) {
    const answer = await ask(server, 'issues/search', {
      componentKeys: project,
      ...where,
      resolved: 'false',
      ps: PAGE_SIZE,
      p: page,
    })
    issues.push(...answer.issues)
    if (answer.issues.length === 0 || issues.length >= answer.paging.total) return issues
  }
}

const severities = (issue) => [
  issue.severity,
  ...(issue.impacts ?? []).map((impact) => impact.severity),
]

// The scanner leaves this file behind. Each line is a name, an equals sign and a value.
const report = Object.fromEntries(
  readFileSync('.scannerwork/report-task.txt', 'utf8')
    .split('\n')
    .filter((line) => line.includes('='))
    .map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1).trim()]),
)

await waitForReport(report.serverUrl, report.ceTaskId)
const issues = await openIssues(report.serverUrl, report.projectKey)
const serious = issues.filter((issue) => severities(issue).some((name) => SERIOUS.has(name)))

for (const issue of serious) {
  const file = issue.component.slice(issue.component.indexOf(':') + 1)
  console.error(`✗ ${file}:${issue.line ?? 1} ${issue.message} (${issue.rule})`)
}
console.log(`SonarQube: ${issues.length} open issues, ${serious.length} critical or high.`)
console.log(`See them all: ${report.dashboardUrl}`)
if (serious.length > 0) process.exitCode = 1
