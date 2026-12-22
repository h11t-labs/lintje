/** Unknown expressions are distinct from an absent field and an explicit null. */
export const unknown = Symbol('expression')
export const spread = Symbol('spread')

function fieldsOf(types, type, seen = new Set()) {
  if (!type || seen.has(type)) return []
  seen.add(type)
  return [
    ...(type.extends ?? []).flatMap((name) => fieldsOf(types, types[name], seen)),
    ...(type.fields ?? []),
  ]
}

/** Same contract for literal data, embedded JSON and the objects a browser actually draws. */
export function checkData(element, value, types, report) {
  const root = element.tagName + '.data'
  const field = element.members.find((member) => member.name === 'data')
  if (!field) {
    report(root, 'deze tag heeft geen data-property')
    return 'checked'
  }
  function visit(data, name, path, depth = 0) {
    const type = types[name]
    if (!['interface', 'union'].includes(type?.kind) || depth > 12) return 'onbekend datatype'
    if (!data || typeof data !== 'object' || Array.isArray(data)) return 'dynamische waarde'
    const partial = data[spread]
    const keys = Object.keys(data)
    if (partial && !keys.length) return 'alle velden dynamisch'
    let fields = fieldsOf(types, type)
    if (type.kind === 'union') {
      const key = type.discriminant
      const choice = data[key]
      if (choice === unknown || (partial && !(key in data))) return 'partial'
      const variant = type.variants.find((v) => v.value === choice)
      if (!variant) {
        report(path + '.' + key, 'kies uit ' + type.variants.map((v) => v.value).join(', '))
        return 'checked'
      }
      fields = [{ name: key }, ...variant.fields]
    }
    const schema = new Map(fields.map((f) => [f.name, f]))
    for (const key of keys) {
      const child = schema.get(key)
      const part = path + '.' + key
      const v = data[key]
      if (!child) report(part, 'bestaat niet in ' + name)
      else if (v === unknown) continue
      else if (Array.isArray(v) && child.type?.endsWith('[]')) {
        const item = child.type.slice(0, -2)
        if (types[item])
          v.forEach((entry, i) => visit(entry, item, part + '[' + i + ']', depth + 1))
      } else if (v && typeof v === 'object') visit(v, child.type, part, depth + 1)
      else if (
        ['ChartData.description', 'DataTableData.caption'].includes(name + '.' + key) &&
        (typeof v !== 'string' || !v.trim())
      )
        report(part, 'geef een leesbare beschrijving')
    }
    if (!partial)
      for (const f of fields)
        if (!f.optional && !Object.hasOwn(data, f.name))
          report(path + '.' + f.name, 'verplicht in ' + name)
    return partial ? 'partial' : 'checked'
  }
  return visit(value, field.type?.text?.replace(/ \| null$/, ''), root)
}
