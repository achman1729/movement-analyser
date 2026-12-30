/**
 * Purpose: Serves the built app the way AWS will, so ZAP scans what visitors would get.
 * How it works: It reads all files in dist once, and then only hands out those. It adds the security headers that the small CloudFront
 * function in infra/site.yaml lists, so there is only one list of them.
 */
import { readdir, readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join } from 'node:path'

const PORT = 4173
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
}

/** The headers that the CloudFront function in the template adds, as pairs of a name and a value. */
function readHeaders(template) {
  const policy = /var policy = \[([^\]]*)\]/.exec(template)?.[1].match(/"[^"]*"/g)
  if (!policy) throw new Error('infra/site.yaml has no "var policy".')
  const values = { policy: policy.map((part) => part.slice(1, -1)).join('; ') }
  const lines = template.split('\n').filter((line) => line.trim().startsWith("headers['"))
  return lines.map((line) => {
    const [, name, text, variable] =
      /headers\['([^']+)'\] = \{ value: (?:'([^']*)'|(\w+)) \}/.exec(line) ?? []
    const value = text ?? values[variable]
    if (!value) throw new Error(`Can't read this line of infra/site.yaml: ${line.trim()}`)
    return [name, value]
  })
}

const securityHeaders = readHeaders(await readFile('infra/site.yaml', 'utf8'))

const files = new Map()
for (const entry of await readdir('dist', { recursive: true, withFileTypes: true })) {
  if (!entry.isFile()) continue
  const path = join(entry.parentPath, entry.name)
  files.set(path.slice('dist'.length), {
    body: await readFile(path),
    type: TYPES[extname(path)] ?? 'application/octet-stream',
  })
}
files.set('/', files.get('/index.html'))

const server = createServer((request, response) => {
  for (const [name, value] of securityHeaders) response.setHeader(name, value)
  const file = files.get(request.url.split('?')[0])
  if (file) {
    response.writeHead(200, { 'Content-Type': file.type, 'Cache-Control': 'no-cache' })
    response.end(file.body)
  } else {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found')
  }
})
server.listen(PORT, () => console.log(`The built app runs at http://localhost:${PORT}`))
