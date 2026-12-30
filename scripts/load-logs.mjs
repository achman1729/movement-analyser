/**
 * Purpose: Loads log files into OpenSearch on your computer, and sets up the dashboard for them.
 * How it works: Start OpenSearch with `pnpm logs:start`, then run `pnpm logs:load` with one or more
 * files. It knows three kinds: the app's own logs, GitHub's security log (exported as JSON) and
 * AWS's CloudTrail records. All end up in one list, so you can see what happened around a moment.
 * Loading a file twice changes nothing, because every entry keeps its own id.
 */
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { basename } from 'node:path'
import { DASHBOARD, INDEX, savedObjects } from './logs-dashboard.mjs'

const OPENSEARCH = 'http://localhost:9200'
const DASHBOARDS = 'http://localhost:5601'

/** Texts are kept whole, to count and sort by. Long ones can also be searched by word. */
const words = { type: 'text', fields: { keyword: { type: 'keyword', ignore_above: 1000 } } }
/** Every field the dashboard asks for. Named here, because a chart fails on a field it can't find. */
const fields = (type, names) => Object.fromEntries(names.map((name) => [name, { type }]))
const mappings = {
  dynamic_templates: [{ texts: { match_mapping_type: 'string', mapping: { type: 'keyword' } } }],
  properties: {
    '@timestamp': { type: 'date' },
    ...fields('keyword', ['source', 'session', 'level', 'event', 'who', 'where', 'what']),
    error: { properties: { message: words, stack: { type: 'text' } } },
    details: {
      properties: {
        ...fields('keyword', ['model', 'delegate', 'readMethod', 'blocked', 'rule', 'file']),
        ...fields('float', ['frames', 'loadMs', 'totalMs']),
        ...fields('float', ['modelAverageMs', 'modelP95Ms', 'readAverageMs']),
      },
    },
  },
}

/**
 * An error as one plain line. It can quote a piece of a log file, and whoever wrote that could hide
 * line breaks or commands for the terminal in it.
 */
const reason = (error) => error.message.replaceAll(/[\n\r]/g, ' ').replaceAll(/\p{Cc}/gu, '')

/** Sends a request, and stops with a clear message if that fails. */
async function send(url, options) {
  const response = await fetch(url, options).catch(() => {
    throw new Error(`No answer from ${url}. Start OpenSearch first, with "pnpm logs:start".`)
  })
  const text = await response.text()
  if (!response.ok) throw new Error(`${url} answered ${response.status}: ${text}`)
  return JSON.parse(text)
}

/** Without an id of its own, an entry gets one made from its contents. */
const idFrom = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex')

/** One line of GitHub's security log. */
const fromGitHub = (entry) => ({
  '@timestamp': new Date(entry['@timestamp'] ?? entry.created_at).toISOString(),
  id: entry._document_id ?? idFrom(entry),
  source: 'github',
  level: 'info',
  event: entry.action,
  who: entry.actor,
  where: entry.actor_location?.country_code,
  what: entry.repo,
})

/** One of AWS's records. */
const fromCloudTrail = (record) => ({
  '@timestamp': new Date(record.eventTime).toISOString(),
  id: record.eventID ?? idFrom(record),
  source: 'aws',
  // AWS says no to a request with an error code. Many of those can mean that someone is trying.
  level: record.errorCode ? 'warn' : 'info',
  event: record.eventName,
  who:
    record.userIdentity?.arn ?? record.userIdentity?.principalId ?? record.userIdentity?.invokedBy,
  where: record.sourceIPAddress,
  what: record.eventSource,
  ...(record.errorCode && {
    error: { message: [record.errorCode, record.errorMessage].filter(Boolean).join(': ') },
  }),
})

/** Works out what kind of file this is, and gives its entries. */
function entriesIn(text) {
  let whole
  try {
    whole = JSON.parse(text)
  } catch {
    // Not one piece of JSON, so it has one entry per line.
    whole = text
      .split('\n')
      .filter((line) => line.trim())
      .map((line) => JSON.parse(line))
  }
  // CloudTrail's download has Records. Its command line answers with Events, with the record as text.
  if (whole.Records) return whole.Records.map(fromCloudTrail)
  if (whole.Events) {
    return whole.Events.map((event) => fromCloudTrail(JSON.parse(event.CloudTrailEvent)))
  }
  const list = Array.isArray(whole) ? whole : [whole]
  return list.map((entry) => (entry.action ? fromGitHub(entry) : { source: 'app', ...entry }))
}

/** Loads one file. */
async function load(file) {
  const entries = entriesIn(await readFile(file, 'utf8'))
  if (entries.some((entry) => !entry.id || !entry.event || !entry['@timestamp'])) {
    throw new Error('This is not a log file of the app, GitHub or AWS.')
  }
  if (entries.length === 0) {
    console.log(`✓ ${basename(file)}: empty`)
    return
  }
  // OpenSearch takes two lines per entry: what to do with it, and the entry.
  const lines = entries.flatMap(({ id, ...entry }) => [{ index: { _id: id } }, entry])
  const { errors, items } = await send(`${OPENSEARCH}/${INDEX}/_bulk?refresh=true`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-ndjson' },
    body: lines.map((line) => `${JSON.stringify(line)}\n`).join(''),
  })
  if (errors) {
    const refused = items.filter(({ index }) => index.error)
    const why = refused[0].index.error.reason
    throw new Error(`OpenSearch refused ${refused.length} of ${items.length} entries: ${why}`)
  }
  console.log(`✓ ${basename(file)}: ${entries.length} entries`)
}

/** Makes the list for the logs, unless it's there already, and the dashboard. */
async function setUp() {
  const { status } = await fetch(`${OPENSEARCH}/${INDEX}`, { method: 'HEAD' }).catch(() => {
    throw new Error('OpenSearch is not running. Start it with "pnpm logs:start".')
  })
  if (status === 404) {
    await send(`${OPENSEARCH}/${INDEX}`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      // One computer, so there is no second one to hold a copy.
      body: JSON.stringify({ settings: { number_of_replicas: 0 }, mappings }),
    })
  }
  const form = new FormData()
  const lines = savedObjects.map((object) => JSON.stringify(object)).join('\n')
  form.append('file', new Blob([lines]), 'dashboard.ndjson')
  const { success, errors } = await send(`${DASHBOARDS}/api/saved_objects/_import?overwrite=true`, {
    method: 'POST',
    headers: { 'osd-xsrf': 'true' },
    body: form,
  })
  if (!success) throw new Error(`The dashboard was refused: ${JSON.stringify(errors)}`)
}

const files = process.argv.slice(2)
try {
  await setUp()
  for (const file of files) {
    await load(file).catch((error) => {
      // Carry on with the other files, but let the command end as failed.
      console.error(`✗ ${basename(file)}: ${reason(error)}`)
      process.exitCode = 1
    })
  }
  console.log(`Open the dashboard: ${DASHBOARDS}/app/dashboards#/view/${DASHBOARD}`)
} catch (error) {
  console.error(`✗ ${reason(error)}`)
  process.exitCode = 1
}
