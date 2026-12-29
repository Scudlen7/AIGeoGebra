import assert from 'node:assert/strict'
import test from 'node:test'
import { loadTs } from './load-ts.mjs'

const { runTurn } = await loadTs('src/chat.ts', { mocks: {
  './pb': 'export const authToken = () => ""',
  './board': `
    export const listObjects = () => globalThis.__progress.objects
    export const executeCommands = () => {
      const state = globalThis.__progress
      state.objects = state.batch.objects
      return state.batch
    }
    export const deleteObjects = names => {
      globalThis.__progress.objects = listObjects().filter(o => !names.includes(o.name))
      return { deleted: names, missing: [] }
    }
  `,
} })

// Exercise the SDK step loop with recorded tool outputs and a local SSE transport.
async function replay(...batches) {
  const state = { reports: [], texts: [], requests: 0, objects: [], retries: [] }
  globalThis.__progress = state
  globalThis.window = { location: { origin: 'http://localhost' } }
  const original = globalThis.fetch
  globalThis.fetch = async (_, init) => {
    const request = JSON.parse(init.body)
    state.lastTool = request.messages.filter(message => message.role === 'tool').at(-1)?.content
    state.choice = request.tool_choice
    const batch = state.batch = batches[state.requests++]
    const name = batch?.tool ?? 'applyCommands'
    const args = batch?.tool ? batch.args : { commands: batch?.results.map(r => r.command) }
    const delta = batch ? { tool_calls: [{ index: 0, type: 'function', id: 'c' + state.requests,
      function: { name, arguments: JSON.stringify(args) } }] } : { content: '结果已确认。' }
    const event = (delta, finish_reason) => 'data: ' + JSON.stringify({
      id: 't', created: 1, model: 'test', choices: [{ index: 0, delta, finish_reason }],
    }) + '\n\n'
    return new Response(event(delta, null) + event({}, batch ? 'tool_calls' : 'stop') + 'data: [DONE]\n\n',
      { headers: { 'content-type': 'text/event-stream' } })
  }
  try {
    state.answer = await runTurn({
      mode: 'geometry', model: 'test', messages: [{ role: 'user', content: '作图' }], signal: new AbortController().signal,
      onText: text => state.texts.push(text),
      onReport: (report, index) => { state.reports[index] = report },
      onActivity: activity => { if (activity.phase === 'retrying') state.retries.push(state.reports.length) },
      onFinish: meta => { state.steps = meta.steps },
    })
    return state
  } finally {
    globalThis.fetch = original
    delete globalThis.__progress
  }
}

const point = (command, value = '?', labels = []) => ({
  results: [{ command, status: 'ok', labels, value, error: null }],
  objects: [{ name: 'P', type: 'point', command, value }],
  warnings: value === '?' ? ['对象 P 未定义'] : [],
})
const rejected = command => ({
  results: [{ command, status: 'failed', labels: [], error: '参数不合法' }], objects: [],
})

test('an unchanged undefined point ends retries even when a redefinition returned no new labels', async () => {
  const state = await replay(point('P=Intersect(f,g)', '?', ['P']), { tool: 'inspectBoard', args: {} },
    point('P=Intersect(g,f)'), point('P=Intersect(f,g,1)'))
  assert.equal(state.requests, 3)
  assert.equal(state.reports.length, 2)
  assert.equal(state.reports.at(-1).results[0].value, '?')
  assert.equal(state.retries[0], 1)
  assert.match(state.answer, /P.*未定义/)
  assert.doesNotMatch(state.answer, /已确认|无解/)
  assert.equal(state.texts.at(-1), state.answer)
  assert.match(state.steps.at(-1), /停止/)
})

test('variants of the same failed assignment stop without dropping actual failures', async () => {
  const state = await replay(...[1, 2, 3, 4, 5].map(i => rejected(`k=Area(${i})`)))
  assert.equal(state.requests, 3)
  assert.deepEqual(state.reports.map(r => r.results[0].status), ['failed', 'failed', 'failed'])
  assert.match(state.answer, /失败.*尚未完成/)
  assert.doesNotMatch(state.answer, /已确认/)
})

test('changing dependencies and a fresh construction after deletion still permit five batches', async () => {
  const retry = v => {
    const report = point('P=Intersect(f,g)')
    report.objects.push({ name: 'v', type: 'numeric', value: String(v), command: 'v=' + v })
    report.results.unshift({ command: 'v=' + v, status: 'ok', value: String(v), labels: [], error: null })
    return report
  }
  const state = await replay(retry(1), retry(2), retry(3), { tool: 'deleteObjects', args: { names: ['P'] } },
    retry(3), point('P=Intersect(f,h)', '(0, 1)'))
  assert.equal(state.reports.length, 5)
  assert.equal(state.answer, '结果已确认。')
})

test('a new failing target gets its own correction and successful recovery still completes', async () => {
  const state = await replay(rejected('P=Bad(f)'), rejected('P=Bad(g)'), rejected('Q=Bad(h)'),
    point('P=(0,1)', '(0, 1)', ['P']))
  assert.equal(state.reports.length, 4)
  assert.equal(state.answer, '结果已确认。')
})

test('styling an existing undefined object is not an attempt to recompute it', async () => {
  const style = command => ({
    results: [{ command, status: 'ok', labels: ['P'], error: null }],
    objects: point('P=Intersect(f,g)').objects,
  })
  const state = await replay(style('SetColor(P,"red")'), style('ShowLabel(P,true)'), point('P=(0,1)', '(0, 1)'))
  assert.equal(state.reports.length, 3)
  assert.equal(state.answer, '结果已确认。')
})

test('a second interception on the same board stops even when the SDK would ask again', async () => {
  const state = await replay(...Array(5).fill(rejected('P=Bad(A)')))
  assert.equal(state.requests, 3)
  assert.equal(state.reports.length, 1)
  assert.match(state.answer, /重复.*尚未完成/)
})

test('a correction can refer to a different case-sensitive label', async () => {
  const state = await replay(rejected('P=Midpoint(a,B)'), point('P=Midpoint(A,B)', '(1, 2)', ['P']))
  assert.equal(state.reports.length, 2)
  assert.equal(state.answer, '结果已确认。')
})

test('clean executions send one final value per object and retain the full UI log', async () => {
  const batch = point('P=(3,4)', '(3, 4)', ['P'])
  batch.results.unshift({ command: 'P=(1,2)', status: 'ok', value: '(1, 2)', labels: ['P'], error: null })
  const state = await replay(batch)
  assert.deepEqual(state.reports[0].results, batch.results)
  assert.equal(JSON.parse(state.lastTool).objects[0].value, '(3, 4)')
  assert.doesNotMatch(state.lastTool, /\(1, 2\)/)
  assert.equal(state.lastTool.split('(3, 4)').length, 2)
  assert.equal(state.choice, 'auto')
})

test('identical successful assignments with no board change finish with a text-only step', async () => {
  const same = point('P=(3,4)', '(3, 4)', ['P'])
  const state = await replay(same, same, same)
  assert.equal(state.choice, 'none')
  assert.equal(state.answer, '结果已确认。')
})
