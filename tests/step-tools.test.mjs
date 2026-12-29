import assert from 'node:assert/strict'
import test from 'node:test'
import { loadTs } from './load-ts.mjs'

const { runTurn } = await loadTs('src/chat.ts', { mocks: {
  './pb': 'export const authToken = () => ""',
  './board': `
    export const listObjects = () => []
    export const executeCommands = () => globalThis.__stepBatch
  `,
} })

test('numeric justifications need measurements and constructed planes must satisfy their equations', async () => {
  const { systemPrompt } = await loadTs('src/prompt.ts')
  assert.match(systemPrompt('probability', []), /辅助概率.*实测/)
  assert.match(systemPrompt('3d', []), /Plane.*不共线.*代回/)
})

const point = (command, value = '(1, 0)') => ({
  objects: [{ name: 'P', type: 'point', command, value }],
  results: [{ command, value, status: 'ok', labels: [], error: null }],
  hint: '核对结果',
})

async function replay(content, ...reports) {
  const tools = []
  const original = globalThis.fetch
  const previousWindow = globalThis.window
  globalThis.window = { location: { origin: 'http://localhost' } }
  globalThis.fetch = async (_, init) => {
    const request = JSON.parse(init.body)
    tools.push(request.tools.map(t => t.function.name))
    const report = globalThis.__stepBatch = reports.shift()
    const delta = report ? { tool_calls: [{ id: 'c' + tools.length, index: 0, type: 'function',
      function: { name: 'applyCommands', arguments: JSON.stringify({ commands: report.results.map(r => r.command) }) },
    }] } : { content: '已作答' }
    const event = (delta, finish_reason) => 'data: ' + JSON.stringify({
      id: 't', created: 1, model: 'test', choices: [{ index: 0, delta, finish_reason }],
    }) + '\n\n'
    return new Response(event(delta, null) + event({}, report ? 'tool_calls' : 'stop') + 'data: [DONE]\n\n',
      { headers: { 'content-type': 'text/event-stream' } })
  }
  try {
    const answer = await runTurn({
      mode: 'graphing', model: 'test', messages: [{ role: 'user', content }],
      signal: new AbortController().signal, onText() {}, onReport() {},
    })
    return { tools, answer }
  } finally {
    globalThis.fetch = original
    globalThis.window = previousWindow
    delete globalThis.__stepBatch
  }
}

test('a complete board skips redundant reads and fitting, but keeps edits and restores tools after warnings', async () => {
  const { tools } = await replay('作图', point('P=(1,0)'), { ...point('P=(2,0)'), warnings: ['命名冲突'] })
  assert.ok(tools[0].includes('inspectBoard') && tools[0].includes('setBoardView'))
  assert.deepEqual(tools[1], ['applyCommands', 'deleteObjects', 'undoLastBatch'])
  assert.deepEqual(tools[2], tools[0])
})

test('explicit viewing and incomplete board results keep the full tool set', async () => {
  const ok = point('P=(1,0)')
  const large = { ...ok, objects: Array.from({ length: 85 }, (_, i) => ({ ...ok.objects[0], name: 'P' + i })) }
  for (const [content, report] of [['作图后居中', ok], ['作图后查看对象', ok], ['把 x 轴的范围设成 [-2,2]', ok], ['作图', large],
    ['作图', point('P=Root(f,0)', '?')], ['作图', point('P=Root(f,0)', null)]]) {
    const { tools } = await replay(content, report)
    assert.deepEqual(tools[1], tools[0], content)
  }
})

test('a switch from initial guess to interval earns just one more attempt on the same undefined target', async () => {
  const first = point('P=Root(f,0)', '?')
  const interval = point('P=Root(f,-1,1)', '?')
  const success = await replay('求零点', first, interval, point('P=Root(f,0,2)'))
  assert.equal(success.answer, '已作答')
  const exhausted = await replay('求零点', first, interval, point('P=Intersect(f,xAxis)', '?'))
  assert.equal(exhausted.tools.length, 3)
  assert.match(exhausted.answer, /P.*未定义/)
  const same = await replay('求零点', first, point('P=Root(f,If(a>0,1,2))', '?'))
  assert.equal(same.tools.length, 2)
  const implicit = point('Root(f,0)', '?')
  implicit.results[0].labels = ['P']
  const relabeled = await replay('求零点', implicit, interval, point('P=Root(f,0,2)'))
  assert.equal(relabeled.answer, '已作答')
})

test('a failed solver change can affect a point and its dependent measurement together', async () => {
  const withMeasurement = command => {
    const report = point(command, '(?, ?)')
    report.objects.push({ name: 'u', type: 'numeric', command: 'x(P)', value: '?' })
    report.results.push({ command: 'u=x(P)', status: 'ok', labels: [], value: '?', error: null })
    return report
  }
  for (const [first, next] of [['Root(f,1)', 'Root(f,-3,3)'], ['(Root(f,1),0)', '(Root(f),0)']]) {
    const state = await replay('求交点及横坐标', withMeasurement('P=' + first),
      withMeasurement('P=' + next), point('P=(1,0)'))
    assert.equal(state.answer, '已作答')
  }
  const stalled = await replay('求交点', withMeasurement('P=Intersect(f,g)'), withMeasurement('P=Intersect(g,f)'))
  assert.match(stalled.answer, /未定义/)
})
