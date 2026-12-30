/**
 * Purpose: Describes the dashboard that shows the app's logs in OpenSearch.
 * How it works: load-logs.mjs sends these descriptions to OpenSearch Dashboards. Each chart names a
 * question for the logs (`query`) and how to show the answer. OpenSearch wants many of the settings
 * as text, hence the JSON.stringify.
 */

/** The list in OpenSearch that holds all logs. */
export const INDEX = 'movement-analyser-logs'
/** The name of the dashboard in its address. */
export const DASHBOARD = 'movement-analyser'

const LOGS = { id: INDEX, type: 'index-pattern', name: 'logs' }

/** Which entries to show: all of them, or those that match. */
const search = (query = '') =>
  JSON.stringify({ query: { query, language: 'kuery' }, filter: [], indexRefName: 'logs' })

/** A chart or table. */
const chart = (id, title, type, query, aggs, params) => ({
  id,
  type: 'visualization',
  attributes: {
    title,
    visState: JSON.stringify({ title, type, aggs, params }),
    uiStateJSON: '{}',
    kibanaSavedObjectMeta: { searchSourceJSON: search(query) },
  },
  references: [LOGS],
})

/** Counts entries. */
const count = { id: '1', type: 'count', schema: 'metric', params: { customLabel: 'Times' } }
/** The average of a number. */
const average = (id, field, customLabel) => ({
  id,
  type: 'avg',
  schema: 'metric',
  params: { field, customLabel },
})
/** One group per moment in time. */
const overTime = {
  id: '9',
  type: 'date_histogram',
  schema: 'segment',
  params: { field: '@timestamp', interval: 'auto', min_doc_count: 1, customLabel: 'Time' },
}
/** One group, or column in a table, per value of a field. */
const per = (id, field, customLabel, schema = 'bucket') => ({
  id,
  type: 'terms',
  schema,
  params: {
    field,
    customLabel,
    size: 20,
    order: 'desc',
    orderBy: '1',
    // Entries without this field still count.
    missingBucket: true,
    missingBucketLabel: '-',
  },
})

/** How a bar or line chart looks. `series` has one item per number that it shows. */
const axes = (type, unit, series) => ({
  type,
  addLegend: true,
  addTooltip: true,
  legendPosition: 'bottom',
  categoryAxes: [
    {
      id: 'x',
      type: 'category',
      position: 'bottom',
      show: true,
      labels: { show: true },
      title: {},
    },
  ],
  valueAxes: [
    {
      id: 'y',
      name: 'y',
      type: 'value',
      position: 'left',
      show: true,
      scale: { type: 'linear', mode: 'normal' },
      labels: { show: true },
      title: { text: unit },
    },
  ],
  seriesParams: series.map(([id, label]) => ({
    show: true,
    type,
    mode: type === 'histogram' ? 'stacked' : 'normal',
    data: { id, label },
    valueAxis: 'y',
    drawLinesBetweenPoints: true,
    showCircles: true,
  })),
})
const table = { perPage: 10, showTotal: false }

const FINISHED = 'event: "analysis finished"'
const charts = [
  chart(
    'logs-problems',
    'Errors and warnings',
    'histogram',
    'level: (error or warn)',
    [count, overTime, per('2', 'level', 'Level', 'group')],
    axes('histogram', 'Times', [['1', 'Times']]),
  ),
  chart(
    'logs-problem-list',
    'What went wrong',
    'table',
    'level: (error or warn)',
    [
      count,
      per('2', 'level', 'Level'),
      per('3', 'event', 'Event'),
      per('4', 'error.message.keyword', 'Message'),
    ],
    table,
  ),
  chart(
    'logs-frame-times',
    'Milliseconds per frame',
    'line',
    FINISHED,
    [
      average('1', 'details.modelAverageMs', 'Finding the joints, average'),
      average('2', 'details.modelP95Ms', 'Finding the joints, 95% stay under'),
      average('3', 'details.readAverageMs', 'Reading the video, average'),
      overTime,
    ],
    axes('line', 'ms', [
      ['1', 'Finding the joints, average'],
      ['2', 'Finding the joints, 95% stay under'],
      ['3', 'Reading the video, average'],
    ]),
  ),
  chart(
    'logs-analyses',
    'Analyses by model',
    'table',
    FINISHED,
    [
      count,
      average('5', 'details.frames', 'Frames'),
      average('6', 'details.loadMs', 'Loading the model, ms'),
      average('7', 'details.totalMs', 'In total, ms'),
      per('2', 'details.model', 'Model'),
      per('3', 'details.delegate', 'Runs on'),
      per('4', 'details.readMethod', 'Reading'),
    ],
    table,
  ),
  chart(
    'logs-blocked',
    'Stopped by the security header',
    'table',
    'event: "blocked by the security header"',
    [
      count,
      per('2', 'details.blocked', 'What was stopped'),
      per('3', 'details.rule', 'Rule'),
      per('4', 'details.file', 'Code that tried it'),
    ],
    table,
  ),
  chart(
    'logs-accounts',
    'GitHub and AWS accounts',
    'table',
    'source: (github or aws)',
    [
      count,
      per('2', 'source', 'Account'),
      per('3', 'event', 'Event'),
      per('4', 'who', 'Who'),
      per('5', 'where', 'Where from'),
    ],
    table,
  ),
  {
    id: 'logs-latest',
    type: 'search',
    attributes: {
      title: 'All entries',
      columns: ['source', 'level', 'event', 'error.message', 'session'],
      sort: [['@timestamp', 'desc']],
      kibanaSavedObjectMeta: { searchSourceJSON: search() },
    },
    references: [LOGS],
  },
]

/** Where each chart goes. The dashboard is 48 columns wide: two charts next to each other. */
const place = (index) => {
  const last = index === charts.length - 1
  return {
    x: (index % 2) * 24,
    y: Math.floor(index / 2) * 14,
    w: last ? 48 : 24,
    h: last ? 20 : 14,
    i: `${index}`,
  }
}

export const savedObjects = [
  {
    id: INDEX,
    type: 'index-pattern',
    attributes: { title: INDEX, timeFieldName: '@timestamp' },
    references: [],
  },
  ...charts,
  {
    id: DASHBOARD,
    type: 'dashboard',
    attributes: {
      title: 'Movement analyser logs',
      panelsJSON: JSON.stringify(
        charts.map((_, index) => ({
          // The version of OpenSearch Dashboards that this description was written for.
          version: '3.10.0',
          panelIndex: `${index}`,
          gridData: place(index),
          embeddableConfig: {},
          panelRefName: `panel_${index}`,
        })),
      ),
      optionsJSON: JSON.stringify({ useMargins: true }),
      // The app keeps its logs for a week, so start with the last seven days.
      timeRestore: true,
      timeFrom: 'now-7d',
      timeTo: 'now',
      kibanaSavedObjectMeta: {
        searchSourceJSON: JSON.stringify({ query: { query: '', language: 'kuery' }, filter: [] }),
      },
    },
    references: charts.map(({ id, type }, index) => ({ id, type, name: `panel_${index}` })),
  },
]
