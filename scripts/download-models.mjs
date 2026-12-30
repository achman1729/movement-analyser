/**
 * Purpose: Downloads MediaPipe's pose models into public/models. They are too big to keep in git.
 * How it works: Run `pnpm models` for lite, full and heavy, or `pnpm models full` for just one. Each
 * file has to match the fingerprint saved here, so a swapped or damaged model never gets into the
 * app. It skips models you already have, and replaces one that doesn't match.
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// The SHA-256 fingerprint of each model. Change one only when you move to a new version on purpose.
const FINGERPRINTS = {
  lite: '59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a',
  full: '5134a3aad27a58b93da0088d431f366da362b44e3ccfbe3462b3827a839011b1',
  heavy: '64437af838a65d18e5ba7a0d39b465540069bc8aae8308de3e318aad31fcbc7b',
}
const VARIANTS = Object.keys(FINGERPRINTS)
// Version 1 of each model. Google also has a "latest" folder, but what's in there can change.
const urlFor = (variant) =>
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/' +
  `pose_landmarker_${variant}/float16/1/pose_landmarker_${variant}.task`

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const targetDir = join(root, 'public', 'models')
mkdirSync(targetDir, { recursive: true })

// The names typed after "pnpm models", checked for typing mistakes.
const requested = process.argv.slice(2)
const unknown = requested.filter((name) => !VARIANTS.includes(name))
if (unknown.length > 0) {
  console.error(`Unknown model: ${unknown.join(', ')}. Choose from ${VARIANTS.join(', ')}.`)
  process.exit(1)
}
const variants = requested.length > 0 ? requested : VARIANTS

/** Whether these are exactly the bytes of the model we expect. */
function matches(variant, bytes) {
  return createHash('sha256').update(bytes).digest('hex') === FINGERPRINTS[variant]
}

/** Explains what went wrong, and lets the command end as failed after the other models. */
function fail(variant, message) {
  console.error(`✗ ${variant}: ${message}`)
  process.exitCode = 1
}

/** Downloads one model, and saves it only if its fingerprint is right. */
async function download(variant) {
  const file = join(targetDir, `pose_landmarker_${variant}.task`)
  if (existsSync(file)) {
    if (matches(variant, readFileSync(file))) {
      console.log(`✓ ${variant}: already downloaded`)
      return
    }
    // Remove it first, so a wrong file can't stay behind if the download fails.
    rmSync(file)
    console.log(`${variant}: the file you have doesn't match its fingerprint, so it's replaced`)
  }
  const url = urlFor(variant)
  let bytes
  try {
    const response = await fetch(url)
    if (!response.ok) throw new Error(`Google answered with ${response.status}`)
    bytes = Buffer.from(await response.arrayBuffer())
  } catch (error) {
    fail(variant, `could not download it (${error.message}).`)
    console.error(`  Check your internet connection, or open this in a browser: ${url}`)
    return
  }
  if (!matches(variant, bytes)) {
    fail(variant, "the downloaded file doesn't match its fingerprint, so it was not saved.")
    return
  }
  writeFileSync(file, bytes)
  console.log(`✓ ${variant}: ${(bytes.length / 1e6).toFixed(1)} MB saved to public/models`)
}

for (const variant of variants) {
  await download(variant)
}
