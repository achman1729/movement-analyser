/**
 * Purpose: Makes MediaPipe's runtime about five times smaller for the first visit.
 * How it works: CloudFront doesn't compress files over 10 MB, and the runtime is bigger. So this
 * compresses it in the dist folder before the upload, under the same name. The upload then has to
 * say "Content-Encoding: br", so that browsers unpack it. Run it once, right after `pnpm build`.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { brotliCompressSync, constants } from 'node:zlib'

const folder = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist', 'wasm')
// Every WebAssembly file starts with these four bytes. A compressed one doesn't.
const WASM_START = Buffer.from('\0asm')

const names = readdirSync(folder).filter((name) => name.endsWith('.wasm'))
if (names.length === 0) throw new Error('No runtime in dist/wasm. Run "pnpm build" first.')

for (const name of names) {
  const file = join(folder, name)
  const original = readFileSync(file)
  if (!original.subarray(0, 4).equals(WASM_START)) {
    throw new Error(`${name} is already compressed. Run "pnpm build" for a fresh one.`)
  }
  // One step below the maximum, which takes much longer and saves little.
  const small = brotliCompressSync(original, {
    params: {
      [constants.BROTLI_PARAM_QUALITY]: 10,
      [constants.BROTLI_PARAM_SIZE_HINT]: original.length,
    },
  })
  writeFileSync(file, small)
  const megabytes = (bytes) => (bytes / 1e6).toFixed(1)
  console.log(`✓ ${name}: ${megabytes(original.length)} MB, now ${megabytes(small.length)} MB`)
}
