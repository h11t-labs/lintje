import { readFileSync, writeFileSync } from 'node:fs'
import { relative, sep } from 'node:path'
import { tagModules } from './entries.mjs'

const modules = tagModules('src')
const categories = JSON.parse(readFileSync('src/categories.json', 'utf8'))
for (const { name, label, elements } of categories) {
  const file = `src/bundle/${name}.ts`
  const lines = [`/** The ${name} category (${label}): importing it defines its tags. */`]
  if (name === 'forms') {
    lines.push(
      '// A form is nothing without its fields, so the inputs come along.',
      "import './inputs'",
    )
  }
  // Sections have no module and one module can define several tags.
  const sources = new Set(elements.map((element) => modules.get(`lintje-${element}`)))
  for (const source of sources) {
    if (!source) continue
    const path = relative('src/bundle', source).split(sep).join('/').replace(/\.ts$/, '')
    lines.push(`import '${path}'`)
  }
  if (name === 'graph') lines.push('', "export type * from '../components/graph/graph/graph'")
  writeFileSync(file, lines.join('\n') + '\n')
}
