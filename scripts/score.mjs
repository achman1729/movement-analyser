/**
 * Purpose: Scores the app against your own labels, with one line for each clip: `pnpm score`.
 * How it works: It looks in the folder "clips" for files that end in .labels.json, each with the
 * joints of the same clip next to it. The app saves both. Git ignores that folder, so your files
 * stay on your computer. The scoring is in src/engine/score.ts.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { runnerImport } from 'vite'

const ENDING = '.labels.json'
/** Always this folder. A folder from the command line could point anywhere on the computer. */
const FOLDER = 'clips'

/** Loads a file of the app itself. Vite turns its TypeScript into something Node can run. */
const load = async (file) => (await runnerImport(`./src/engine/${file}`)).module
const { labelsFromJson } = await load('labels.ts')
const { recordingFromJson } = await load('recording.ts')
const { scoreClip } = await load('score.ts')

const names = readdirSync(FOLDER).filter((name) => name.endsWith(ENDING))
if (names.length === 0) throw new Error(`There is no file that ends in ${ENDING} in ${FOLDER}.`)

const scores = names.map((name) => {
  const read = (file) => readFileSync(join(FOLDER, file), 'utf8')
  const clip = name.slice(0, -ENDING.length)
  const recording = recordingFromJson(read(`${clip}.json`))
  return { clip, ...scoreClip(recording, labelsFromJson(read(name))) }
})

const share = (part, all, what = '') => (all === 0 ? 'no labels' : `${part} of ${all}${what}`)
const largest = (errors) => {
  if (errors.length === 0) return 'no labels'
  return `${Math.max(...errors.map(Math.abs)).toFixed(1)}° at most`
}

console.table(
  scores.map(({ clip, found, marked, depthRight, depthKnown, kneeErrors }) => ({
    clip,
    'reps found': found,
    'reps marked': marked,
    'depth right': share(depthRight, depthKnown),
    'knee off by': largest(kneeErrors),
  })),
)

// Clips without marks say nothing about the reps, so they don't count here.
const marked = scores.filter((score) => score.marked > 0)
const sum = (key) => scores.reduce((total, score) => total + score[key], 0)
const right = marked.filter((score) => score.repsRight).length
console.log(`Reps right: ${share(right, marked.length, ' sets')}. The target is 95%.`)
const depth = share(sum('depthRight'), sum('depthKnown'), ' reps')
console.log(`Depth right: ${depth}. The target is 90%.`)
const errors = scores.flatMap((score) => score.kneeErrors)
console.log(`Knee angle off by: ${largest(errors)}. The target is 5°.`)
