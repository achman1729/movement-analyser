/**
 * Purpose: Fails the checks on GitHub and Harness when ZAP finds a security hole in the running app.
 * How it works: It reads the report that scripts/scan-running-app.sh made, lists every warning of low
 * risk or higher, and stops with an error if there are any.
 */
import { readFileSync } from 'node:fs'

const RISKS = ['info', 'low', 'medium', 'high']

const report = JSON.parse(readFileSync('zap-reports/zap-report.json', 'utf8'))
// ZAP always has at least a remark about a page it opened, so an empty report means it saw nothing.
if (!report.site?.length) throw new Error('ZAP did not reach the app.')

const alerts = report.site.flatMap((site) => site.alerts)
const warnings = alerts.filter((alert) => Number(alert.riskcode) > 0)
for (const { name, riskcode, pluginid, instances } of warnings) {
  console.error(`✗ ${name} (${RISKS[riskcode]} risk, rule ${pluginid}) at ${instances[0].uri}`)
}
console.log(`ZAP: ${warnings.length} warnings.`)
if (warnings.length > 0) process.exitCode = 1
