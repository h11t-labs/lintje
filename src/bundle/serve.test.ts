/**
 * `npx lintje examples` serves the pages out of the package, so they reach for nothing the package
 * leaves out. The command is tested as a reader runs it: from another folder, over HTTP.
 */
import { spawn, spawnSync, type ChildProcess } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs'
import { get, type IncomingMessage } from 'node:http'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const PACKAGE = JSON.parse(readFileSync('package.json', 'utf8')) as {
  files: string[]
  bin: { lintje: string }
}
const BIN = resolve(PACKAGE.bin.lintje)
// A call that should stop at once; one that starts a server instead would never return.
const ONCE = { encoding: 'utf8', timeout: 4000 } as const

describe('npx lintje', () => {
  let server: ChildProcess
  let address: URL

  beforeAll(async () => {
    server = spawn(process.execPath, [BIN, 'styleguide', '--port', '0'], { cwd: tmpdir() })
    const line = await new Promise<string>((done, failed) => {
      server.stdout!.once('data', (data: Buffer) => done(String(data).split('\n')[0]!))
      server.once('exit', (status) => failed(new Error(`the server stopped: ${status}`)))
    })
    address = new URL(line)
  })
  afterAll(() => {
    server.kill()
  })

  // `path` goes over the line as it stands: a `URL` would fold the `..` away.
  const request = (path: string) =>
    new Promise<{ response: IncomingMessage; body: string }>((done, failed) => {
      get({ host: '127.0.0.1', port: address.port, path }, (response) => {
        let body = ''
        response.on('data', (chunk) => (body += chunk))
        response.on('end', () => done({ response, body }))
      }).on('error', failed)
    })

  it('opens the page it is asked for, query and all', async () => {
    expect(address.pathname).toBe('/examples/styleguide/')
    const { response, body } = await request(`${address.pathname}?element=tabs&mode=dark`)
    expect(response.statusCode).toBe(200)
    expect(response.headers['content-type']).toContain('text/html')
    expect(response.headers['cache-control']).toBe('no-store')
    expect(body).toBe(readFileSync('examples/styleguide/index.html', 'utf8'))
  })

  it('serves a module as a script', async () => {
    const { response } = await request('/examples/styleguide/index.js')
    expect(response.headers['content-type']).toContain('text/javascript')
  })

  it.each([
    ['/', '/examples/'],
    ['/examples', '/examples/'],
    ['/examples/chat?mode=dark', '/examples/chat/?mode=dark'],
  ])('sends %s to %s', async (from, to) => {
    const { response } = await request(from)
    expect(response.statusCode).toBe(302)
    expect(response.headers.location).toBe(to)
  })

  it.each([
    '/package.json',
    '/examples/../package.json',
    '/examples/..%2fpackage.json',
    '/examples/%2e%2e/package.json',
    '/examples/..%5cpackage.json',
    '/.git/HEAD',
    '/examples/%',
    '/examples/missing.js',
    '/examples/index.html/x',
    `/examples/${'x'.repeat(300)}`,
  ])('does not serve %s', async (path) => {
    const { response } = await request(path)
    expect(response.statusCode).toBe(404)
    // A page that leaves a body unread would keep the connection.
    expect(response.headers['content-length']).toBe('0')
  })

  it.each([
    [[]],
    [['examples', 'chat']],
    [['unknown']],
    [['examples', '--port', 'x']],
    [['examples', '--host=']],
    [['skills', 'lintje']],
    [['skills', '--port', '1']],
  ])('answers %j with how to call it', (args) => {
    const { status, stderr } = spawnSync(process.execPath, [BIN, ...args], ONCE)
    expect(status).toBe(2)
    expect(stderr).toContain('npx lintje <styleguide|examples>')
  })

  it('says so when the port it is given is taken', () => {
    const args = [BIN, 'examples', '--port', address.port]
    const { status, stderr } = spawnSync(process.execPath, args, ONCE)
    expect(status).toBe(1)
    expect(stderr).toContain(`Poort ${address.port} is bezet`)
  })
})

describe('npx lintje skills', () => {
  const install = (...folders: string[]) => {
    const cwd = mkdtempSync(join(tmpdir(), 'lintje-skills-'))
    for (const folder of folders) mkdirSync(join(cwd, folder), { recursive: true })
    const home = mkdtempSync(join(tmpdir(), 'lintje-home-'))
    const env = { ...process.env, HOME: home, USERPROFILE: home }
    const run = (...flags: string[]) =>
      spawnSync(process.execPath, [BIN, 'skills', ...flags], { ...ONCE, cwd, env })
    return { cwd, home, run }
  }
  const skills = readdirSync('skills')

  // A colleague may use another assistant than the one whose folder is there.
  it.each([[], ['--project']])('puts every skill in both folders of the project %s', (...flags) => {
    const { cwd, home, run } = install('.claude')
    expect(run(...flags).status).toBe(0)
    for (const folder of ['.claude', '.agents'])
      expect(readdirSync(join(cwd, folder, 'skills')).sort()).toEqual(skills)
    expect(readdirSync(home)).toEqual([])
  })

  it.each(['--global', '-g'])('puts them in the home folder with %s', (flag) => {
    const { cwd, home, run } = install()
    expect(run(flag).status).toBe(0)
    for (const folder of ['.claude', '.agents'])
      expect(readdirSync(join(home, folder, 'skills')).sort()).toEqual(skills)
    expect(readdirSync(cwd)).toEqual([])
  })

  it.each([['--project', '--global'], ['--port', '1'], ['lintje']])('refuses %s', (...flags) => {
    const { cwd, home, run } = install()
    expect(run(...flags).status).toBe(2)
    expect([...readdirSync(cwd), ...readdirSync(home)]).toEqual([])
  })

  it('replaces its own folder whole, and leaves the skills of others', () => {
    const { cwd, run } = install('.claude/skills/lintje', '.claude/skills/other')
    writeFileSync(join(cwd, '.claude/skills/lintje/gone.md'), '')
    writeFileSync(join(cwd, '.claude/skills/other/SKILL.md'), '')
    run()
    expect(existsSync(join(cwd, '.claude/skills/lintje/gone.md'))).toBe(false)
    expect(existsSync(join(cwd, '.claude/skills/other/SKILL.md'))).toBe(true)
  })
})

describe('the examples in the package', () => {
  const files = readdirSync('examples', { recursive: true, encoding: 'utf8' })
    .map((file) => file.replaceAll('\\', '/'))
    .filter((file) => /\.(html|js)$/.test(file))

  it('carries them, with the command and the skills', () => {
    expect(PACKAGE.files).toEqual(expect.arrayContaining(['examples', 'bin', 'skills']))
  })

  // By name, not by resolving: markup in a module is relative to the page that draws it.
  it('reach for nothing outside it', () => {
    const left = readdirSync('.')
      .filter((name) => !PACKAGE.files.includes(name))
      .map((name) => name.replaceAll('.', '\\.'))
      .join('|')
    const reach = new RegExp(`(?:\\.\\./|["'\`(=]/)(?:${left})(?![\\w.-])[^"'\`)\\s>]*`, 'g')
    const outside = files.flatMap((file) =>
      [...readFileSync(join('examples', file), 'utf8').matchAll(reach)].map(
        ([path]) => `${file}: ${path}`,
      ),
    )
    expect(outside).toEqual([])
  })
})
