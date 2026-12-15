#!/usr/bin/env node
/**
 * Serves the style guide and the examples from this package, or from this repository
 * (`npm run dev`), and puts its agent skills in a project: all belong to the version they came
 * with. Plain Node, no dependencies.
 *
 *   npx lintje styleguide
 *   npx lintje examples [--port 5180] [--host 127.0.0.1]
 *   npx lintje skills [--project | --global]
 *
 * Every response says `no-store`, so a page always loads the latest `dist-elements/` build.
 */
import { cpSync, createReadStream, existsSync, readdirSync, rmSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { connect, isIPv6 } from 'node:net'
import { homedir, networkInterfaces } from 'node:os'
import { extname, join } from 'node:path'
import { createInterface } from 'node:readline'
import { pipeline } from 'node:stream'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const PAGES = { styleguide: '/examples/styleguide/', examples: '/examples/' }
// What a page loads, and nothing else: in the repository the root also holds `.git`.
const SERVED = /^\/(examples|dist-elements|dist-icons)\//
// Claude Code reads its own folder, most other assistants the shared one; in a project and at home.
const ASSISTANTS = ['.claude', '.agents']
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
    if (process.argv[2] === 'skills') {
      const { values } = parseArgs({
        args: process.argv.slice(3),
        options: { project: { type: 'boolean' }, global: { type: 'boolean', short: 'g' } },
      })
      if (!(values.project && values.global)) return { skills: true, ...values }
    }
    const { values, positionals } = parseArgs({
      allowPositionals: true,
      options: { port: { type: 'string' }, host: { type: 'string', default: '127.0.0.1' } },
    })
    const [name, ...rest] = positionals
    const { port, host } = values
    const known = Object.hasOwn(PAGES, name ?? '') && !rest.length
    const valid = port === undefined || (/^\d+$/.test(port) && Number(port) < 65_536)
    // An empty host, an unset variable in a script, would open the server to the whole network.
    if (known && valid && host) return { page: PAGES[name], port: port && Number(port), host }
  } catch {
    // An unknown option gets the usage line too.
  }
  return fail(
    'npx lintje <styleguide|examples> [--port <n>] [--host <address>], of npx lintje skills [--project|--global]',
    2,
  )
}

/** Asks for the project or the home folder. Without a terminal, as in a script, it is the project. */
async function askBase() {
  if (!process.stdin.isTTY || !process.stdout.isTTY) return '.'
  const prompt = createInterface({ input: process.stdin, output: process.stdout })
  console.log('Waar wil je de skills?')
  console.log(`  1  in dit project (${process.cwd()})`)
  console.log(`  2  voor al je projecten (${homedir()})`)
  const answer = await new Promise((done) => {
    prompt.once('close', () => done(undefined))
    const ask = () =>
      prompt.question('Kies 1 of 2 [1]: ', (line) =>
        ['', '1', '2'].includes(line.trim()) ? done(line.trim()) : ask(),
      )
    ask()
  })
  prompt.close()
  if (answer === undefined) return fail('\nNiets geïnstalleerd.')
  return answer === '2' ? homedir() : '.'
}

/**
 * Copies the skills into the folders of the assistants. Each folder of ours is replaced whole, so a
 * file that a new version drops does not stay behind; a link to the package, from another
 * installer, is removed as a link.
 */
function installSkills(base) {
  for (const folder of ASSISTANTS) {
    for (const name of readdirSync(join(ROOT, 'skills'))) {
      const target = join(base, folder, 'skills', name)
      rmSync(target, { recursive: true, force: true })
      cpSync(join(ROOT, 'skills', name), target, { recursive: true })
      console.log(target)
    }
  }
  console.log('Geïnstalleerd. Draai dit opnieuw na een nieuwe versie van Lintje.')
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
    // `pipeline` also closes the file when the reader leaves the page while it loads.
    else pipeline(createReadStream(found.file), response, () => {})
  }
}

/**
 * Whether something answers on the port. Binding does not tell: next to a server on every
 * address, macOS also grants the port on 127.0.0.1, and that server would go silent.
 */
function isTaken(port) {
  return new Promise((done) => {
    const socket = connect({ port, host: 'localhost' })
    socket.once('error', () => done(false))
    socket.once('connect', () => {
      socket.destroy()
      done(true)
    })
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
    if (port !== 0 && (await isTaken(port))) continue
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

/** The hosts a reader can open: on every address, this machine first and then its network ones. */
function hostsOf(host) {
  if (host === '127.0.0.1' || host === '::1') return ['localhost']
  if (host !== '0.0.0.0' && host !== '::') return [isIPv6(host) ? `[${host}]` : host]
  const network = Object.values(networkInterfaces())
    .flat()
    .filter(({ family, internal }) => family === 'IPv4' && !internal)
  return ['localhost', ...network.map(({ address }) => address)]
}

const { skills, project, global, page, port, host } = options()
if (skills) {
  installSkills(project ? '.' : global ? homedir() : await askBase())
  process.exit()
}
if (!existsSync(join(ROOT, 'dist-elements/lintje.js'))) {
  console.error('dist-elements/ ontbreekt; bouw de elementen eerst met npm run build:elements.')
}
const actual = await serve(port, host)
for (const name of hostsOf(host)) console.log(`http://${name}:${actual}${page}`)
console.log('Stoppen met Ctrl+C.')
