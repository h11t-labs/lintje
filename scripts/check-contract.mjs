import { execFileSync } from 'node:child_process'
import { appendFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { contract, compare } from './contract.mjs'

const base = process.argv[2] ?? 'origin/main'
const sha = execFileSync('git', ['rev-parse', '--verify', '--end-of-options', base + '^{commit}'], {
  encoding: 'utf8',
}).trim()
const dir = mkdtempSync(join(tmpdir(), 'lintje-contract-'))
try {
  const input = execFileSync('git', ['archive', '--format=tar', sha, 'src'], {
    maxBuffer: 64 * 1024 * 1024,
  })
  execFileSync('tar', ['-xf', '-', '-C', dir], { input })
  const report = compare(contract(join(dir, 'src')), contract('src'))
  console.log('Publiek contract ten opzichte van ' + sha + '\n' + report)
  if (process.env.GITHUB_STEP_SUMMARY) {
    const summary =
      report.length > 100000
        ? report.slice(0, 100000) + '\n… Zie het log voor het hele overzicht.'
        : report
    appendFileSync(
      process.env.GITHUB_STEP_SUMMARY,
      '## Publiek contract ten opzichte van `' +
        sha +
        '`\n\n' +
        summary
          .split('\n')
          .map((line) => '    ' + line)
          .join('\n') +
        '\n',
    )
  }
} finally {
  rmSync(dir, { recursive: true, force: true })
}
