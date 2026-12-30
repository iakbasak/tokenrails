// A stand-in for the model, to try the whole setup without an agent or a cent: a local server that answers Claude Code
// with a fixed script. It writes a screen with a hand-written <button>, a raw colour and a raw size, then a clean one if
// it is sent back. What the bench, the hooks and Claude Code do around it is real.
// Usage: node fake-model.mjs <log file> [port]   (then point ANTHROPIC_BASE_URL at http://127.0.0.1:<port>)
import { appendFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'

const [log, port = '4517'] = process.argv.slice(2)
writeFileSync(log, '')

const BAD = `export function TaskScreen() {
  return <button style={{ color: '#ff0000', padding: '13px' }}>Delete account</button>
}
`
const GOOD = `import { Button } from '@primer/react'

export function TaskScreen() {
  return <Button variant="danger">Delete account</Button>
}
`
const text = (content) => (typeof content === 'string' ? content : (content ?? []).map((b) => b.text ?? (b.content ? text(b.content) : '')).join('\n'))

/** The next answer: content blocks. `cwd` is the cell's workspace, from Claude Code's own system prompt. */
function answer({ messages, tools = [], system }) {
  const has = (name) => tools.some((t) => t.name === name)
  if (has('StructuredOutput')) {
    // The judge: a made-up pass for every rubric it lists, so the scores of a fake run mean nothing
    const ids = [...text(messages.at(0).content).matchAll(/^- id: (\S+)/gm)].map((m) => m[1])
    if (messages.some((m) => m.role === 'assistant')) return [{ type: 'text', text: 'Done.' }]
    const verdicts = ids.map((rubricId) => ({ rubricId, pass: true, score: 1, reasoning: 'fake verdict' }))
    return [{ type: 'tool_use', name: 'StructuredOutput', input: { verdicts, overallNotes: 'fake' } }]
  }
  if (!has('Write')) return [{ type: 'text', text: 'ok' }]
  const cwd = /working directory: (\S+)/i.exec(`${text(system)}\n${messages.map((m) => text(m.content)).join('\n')}`)?.[1]
  const file = `${cwd}/src/task/index.tsx`
  const last = text(messages.at(-1).content)
  const step = messages.filter((m) => m.role === 'assistant').length
  if (step === 0)
    return [
      { type: 'tool_use', name: 'Read', input: { file_path: file } },
      { type: 'tool_use', name: 'Read', input: { file_path: `${cwd}/design/brief.txt`, limit: 5 } },
      ...(has('Skill') ? [{ type: 'tool_use', name: 'Skill', input: { skill: 'tokenrails' } }] : []),
    ]
  if (step === 1) return [{ type: 'tool_use', name: 'Write', input: { file_path: file, content: BAD } }]
  // Ignores the edit hook on purpose, so the check before finishing (the Stop hook) is tried too
  if (last.includes('before you finish')) return [{ type: 'tool_use', name: 'Write', input: { file_path: file, content: GOOD } }]
  return [{ type: 'text', text: 'Done.' }]
}

createServer((req, res) => {
  let body = ''
  req.on('data', (d) => (body += d))
  req.on('end', () => {
    if (!req.url.startsWith('/v1/messages') || req.url.includes('count_tokens')) {
      res.writeHead(req.url.includes('count_tokens') ? 200 : 404, { 'content-type': 'application/json' })
      return res.end('{"input_tokens":1}')
    }
    const request = JSON.parse(body)
    const blocks = answer(request).map((b, i) => (b.type === 'tool_use' ? { ...b, id: `toolu_${Date.now()}_${i}` } : b))
    appendFileSync(log, JSON.stringify({ request, blocks }) + '\n')
    const stop_reason = blocks.some((b) => b.type === 'tool_use') ? 'tool_use' : 'end_turn'
    const message = {
      id: `msg_${Date.now()}`,
      type: 'message',
      role: 'assistant',
      model: request.model,
      stop_sequence: null,
      usage: { input_tokens: 1, output_tokens: 1 },
    }
    if (!request.stream) {
      res.writeHead(200, { 'content-type': 'application/json' })
      return res.end(JSON.stringify({ ...message, content: blocks, stop_reason }))
    }
    res.writeHead(200, { 'content-type': 'text/event-stream' })
    const send = (type, data) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`)
    send('message_start', { message: { ...message, content: [], stop_reason: null } })
    blocks.forEach((b, index) => {
      const tool = b.type === 'tool_use'
      send('content_block_start', { index, content_block: tool ? { ...b, input: {} } : { type: 'text', text: '' } })
      send('content_block_delta', {
        index,
        delta: tool ? { type: 'input_json_delta', partial_json: JSON.stringify(b.input) } : { type: 'text_delta', text: b.text },
      })
      send('content_block_stop', { index })
    })
    send('message_delta', { delta: { stop_reason, stop_sequence: null }, usage: { output_tokens: 1 } })
    send('message_stop', {})
    res.end()
  })
}).listen(Number(port), '127.0.0.1', () => console.log(`fake model on http://127.0.0.1:${port}`))
