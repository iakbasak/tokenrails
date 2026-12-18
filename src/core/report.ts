import { relative } from 'node:path'
import type { Finding } from './types.js'

const RULES: Record<string, string> = {
  'raw-values': 'A colour, size or other value written by hand where the design system has a token',
  'local-tokens': 'A custom property defined outside the token file',
  'undefined-variable': 'A var(--name) the design system does not define',
  'css-in-js': 'A hand-written value in CSS-in-JS',
  'object-styles': 'A hand-written value in a style object',
  'markup-values': 'A hand-written value in markup: an inline style or an arbitrary utility class',
  'component-reuse': 'A hand-written element where the design system has a component',
  'component-registry': 'A new component the design system does not list',
  'component-variants': 'A variant the component does not have',
  'component-overrides': 'A property the component owns, overridden from outside',
  'missing-usage': 'A token or component without a usage note',
}

const path = (cwd: string, file: string) => relative(cwd, file).replaceAll('\\', '/')
const text = (f: Finding) => [f.message, f.suggestion && `Use ${f.suggestion}.`, f.detail].filter(Boolean).join('\n')

/** GitHub Actions workflow commands: each finding shows on its line in the pull request's diff. */
export function githubAnnotations(findings: Finding[], cwd: string): string {
  // https://docs.github.com/actions/reference/workflow-commands-for-github-actions
  const data = (s: string) => s.replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A')
  const prop = (s: string) => data(s).replaceAll(':', '%3A').replaceAll(',', '%2C')
  return findings
    .map((f) => `::error file=${prop(path(cwd, f.file))},line=${Math.max(f.line, 1)},title=${prop(`Tokenrails ${f.rule}`)}::${data(text(f))}`)
    .join('\n')
}

/** SARIF 2.1.0, for GitHub code scanning and other tools that read it. */
export function sarif(findings: Finding[], cwd: string, version: string): string {
  const ids = [...new Set(findings.map((f) => f.rule))].sort()
  const log = {
    $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
    version: '2.1.0',
    runs: [
      {
        tool: {
          driver: {
            name: 'Tokenrails',
            version,
            informationUri: 'https://github.com/iakbasak/tokenrails',
            rules: ids.map((id) => ({ id, shortDescription: { text: RULES[id] ?? id } })),
          },
        },
        results: findings.map((f) => ({
          ruleId: f.rule,
          level: 'error',
          message: { text: text(f) },
          locations: [{ physicalLocation: { artifactLocation: { uri: path(cwd, f.file) }, region: { startLine: Math.max(f.line, 1) } } }],
        })),
      },
    ],
  }
  return JSON.stringify(log, null, 2) + '\n'
}
