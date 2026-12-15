#!/usr/bin/env node
/**
 * Serves the style guide and the examples from this package, or from this repository
 * (`npm run dev`): the pages belong to the version they came with. Plain Node, no dependencies.
 *
 *   npx lintje styleguide
 *   npx lintje examples [--port 5180] [--host 127.0.0.1]
 *
 * Every response says `no-store`, so a page always loads the latest `dist-elements/` build.
 */
import { createReadStream, existsSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { connect } from 'node:net'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const PAGES = { styleguide: '/examples/styleguide/', examples: '/examples/' }
// What a page loads, and nothing else: in the repository the root also holds `.git`.
const SERVED = /^\/(examples|dist-elements|dist-icons)\//
const PORT = 5180
const TRIES = 20
const TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
}

function fail(message, status = 1) {
  console.error(message)
  process.exit(status)
}

function options() {
  try {
    const { values, positionals } = parseArgs({
      allowPositionals: true,
      options: { port: { type: 'string' }, host: { type: 'string', default: '127.0.0.1' } },
    })
    const start = positionals.length === 1 && Object.hasOwn(PAGES, positionals[0])
    const port = values.port === undefined ? undefined : Number(values.port)
    const valid = port === undefined || (Number.isInteger(port) && port >= 0 && port < 65_536)
    if (start && valid) return { start: PAGES[positionals[0]], port, host: values.host }
  } catch {
    // An unknown option gets the usage line too.
  }
  return fail('npx lintje <styleguide|examples> [--port <n>] [--host <address>]', 2)
}

/** The file a request names, `{ redirect }` for a folder without its slash, or nothing. */
function resolve(url) {
  // `URL` folds `..` away; decoding can bring one back, so that one is refused.
  const { pathname, search } = new URL(url, 'http://localhost')
  const path = decodeURIComponent(pathname)
  if (path === '/') return { redirect: `${PAGES.examples}${search}` }
  if (!SERVED.test(`${path}/`) || /(^|[/\\])\.\.([/\\]|$)|\0/.test(path)) return undefined
  const file = join(ROOT, path)
  const stat = statSync(file, { throwIfNoEntry: false })
  if (stat?.isFile() && !path.endsWith('/')) return { file, size: stat.size }
  if (!stat?.isDirectory()) return undefined
  // Without the slash, every relative path on the page is one folder off.
  if (!path.endsWith('/')) return { redirect: `${encodeURI(path)}/${search}` }
  const index = statSync(join(file, 'index.html'), { throwIfNoEntry: false })
  return index && { file: join(file, 'index.html'), size: index.size }
}

/** What cannot be decoded or is too long for a file name is not found, like a missing file. */
function find(url) {
  try {
    return resolve(url)
  } catch {
    return undefined
  }
}

function respond(request, response) {
  response.setHeader('Cache-Control', 'no-store')
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end()
    return
  }
  const found = find(request.url)
  if (!found) {
    // No body: the icon loader leaves the one of a missing icon unread, and that holds the connection.
    response.writeHead(404, { 'Content-Length': 0 }).end()
  } else if (found.redirect) {
    response.writeHead(302, { Location: found.redirect }).end()
  } else {
    response.writeHead(200, {
      'Content-Type': TYPES[extname(found.file)] ?? 'application/octet-stream',
      'Content-Length': found.size,
    })
    if (request.method === 'HEAD') response.end()
    else
      createReadStream(found.file)
        .on('error', () => response.destroy())
        .pipe(response)
  }
}

/**
 * Whether something answers on the port. Binding does not tell: next to a server on every
 * address, macOS also grants the port on 127.0.0.1, and that server would go silent.
 */
function isTaken(port, host) {
  return new Promise((done) => {
    const socket = connect({ port, host })
    socket.once('connect', () => done(true)).once('error', () => done(false))
    socket.once('connect', () => socket.destroy())
  })
}

function listen(port, host) {
  return new Promise((done, failed) => {
    const server = createServer(respond)
    server.once('error', failed).listen(port, host, () => done(server.address().port))
  })
}

/** Listens on the port asked for, or else on the first free one from 5180. */
async function serve(asked, host) {
  const last = asked ?? PORT + TRIES - 1
  for (let port = asked ?? PORT; port <= last; port++) {
    if (port !== 0 && (await isTaken(port, 'localhost'))) continue
    try {
      return await listen(port, host)
    } catch (error) {
      if (error.code !== 'EADDRINUSE') fail(`De server start niet: ${error.message}`)
    }
  }
  return fail(
    asked === undefined
      ? `De poorten ${PORT} tot en met ${last} zijn bezet. Kies er zelf een met --port <n>.`
      : `Poort ${asked} is bezet. Kies een andere met --port <n>.`,
  )
}

const { start, port, host } = options()
if (!existsSync(join(ROOT, 'dist-elements/lintje.js'))) {
  console.error('dist-elements/ ontbreekt; bouw de elementen eerst met npm run build:elements.')
}
const actual = await serve(port, host)
console.log(`http://localhost:${actual}${start}\nStoppen met Ctrl+C.`)
