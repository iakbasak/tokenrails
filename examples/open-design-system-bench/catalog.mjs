// Writes the bench's component catalog ("catalog-json") from the types @primer/react ships: every name each entry point
// exports, and the props Primer itself declares for each component (not the HTML ones, which the bench allows anyway).
// Usage: node catalog.mjs <folder with node_modules/@primer/react> <catalog.json>
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const [app, out] = process.argv.slice(2).map((p) => resolve(p))
const ts = createRequire(join(app, 'package.json'))('typescript')
const pkg = join(app, 'node_modules/@primer/react')
const { exports, version } = JSON.parse(readFileSync(join(pkg, 'package.json'), 'utf8'))
const entries = ['.', './experimental', './deprecated', './next'].map((e) => join(pkg, exports[e].types))
const program = ts.createProgram(entries, {
  jsx: ts.JsxEmit.ReactJSX,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  target: ts.ScriptTarget.ES2022,
  strict: true,
  skipLibCheck: true,
  types: [],
})
const checker = program.getTypeChecker()
const found = new Map()

for (const entry of entries) {
  const file = program.getSourceFile(entry)
  for (const symbol of checker.getExportsOfModule(checker.getSymbolAtLocation(file))) {
    // A name can come from two entry points (Dialog, Banner): the catalog has one entry with the props of both
    const props = found.get(symbol.name) ?? new Map()
    found.set(symbol.name, props)
    const target = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol
    if (!(target.flags & ts.SymbolFlags.Value) || !/^[A-Z]/.test(symbol.name)) continue
    const type = checker.getTypeOfSymbolAtLocation(target, file)
    const inputs = [...type.getCallSignatures(), ...type.getConstructSignatures()].flatMap((s) => {
      const first = s.getParameters()[0]
      if (!first) return []
      const t = checker.getApparentType(checker.getTypeOfSymbolAtLocation(first, file))
      return t.isUnion() ? t.types : [t]
    })
    for (const prop of inputs.flatMap((t) => checker.getPropertiesOfType(t))) {
      // HTML's own, unless Primer declares it too (Table's cellPadding)
      const html = prop.declarations?.length && prop.declarations.every((d) => d.getSourceFile().fileName.includes('@types/react'))
      if (html || props.has(prop.name)) continue
      const text = checker.typeToString(checker.getTypeOfSymbolAtLocation(prop, file), undefined, ts.TypeFormatFlags.NoTruncation)
      props.set(prop.name, {
        name: prop.name,
        type: text.length > 200 ? `${text.slice(0, 200)}…` : text,
        required: !(prop.flags & ts.SymbolFlags.Optional),
        defaultValue: null,
        description: '',
      })
    }
  }
}

// Props Primer documents but its types get from HTML or a wrapper (RelativeTime's prefix): real props too
for (const c of Object.values(JSON.parse(readFileSync(join(pkg, 'generated/components.json'), 'utf8')).components))
  for (const p of c.props ?? []) {
    const props = found.get(c.name)
    if (props && !props.has(p.name)) props.set(p.name, { name: p.name, type: p.type ?? 'unknown', required: !!p.required, defaultValue: null, description: '' })
  }

const components = [...found]
  .sort(([a], [b]) => (a < b ? -1 : 1))
  .map(([name, props]) => ({
    name,
    importPath: '@primer/react',
    barrelImport: '@primer/react',
    exports: [{ displayName: name, description: '', props: [...props.values()] }],
  }))
writeFileSync(out, JSON.stringify({ version: 1, generatedAt: `@primer/react ${version}`, components }, null, 1) + '\n')
const withProps = components.filter((c) => c.exports[0].props.length).length
console.log(`Catalog: ${components.length} exports of @primer/react ${version}, ${withProps} with props.`)
