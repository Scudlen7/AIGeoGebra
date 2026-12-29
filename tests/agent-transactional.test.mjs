import assert from 'node:assert/strict'
import test from 'node:test'
import { loadTs } from './load-ts.mjs'

function sseStream(events) {
  return new Response(
    events.map(event => `data: ${JSON.stringify(event)}\n\n`).join('') + 'data: [DONE]\n\n',
    { headers: { 'content-type': 'text/event-stream' } },
  )
}

async function transactionalFixture(replies, {
  mode = 'geometry',
  initialObjects = [],
  supportsRestore = true,
  failRestore = false,
  customExecute,
  messages = [{ role: 'user', content: '作图' }],
  extraMocks = {},
} = {}) {
  const state = {
    requests: [],
    executions: [],
    restores: [],
    reports: [],
    activities: [],
    finish: null,
    objects: initialObjects.map(o => ({ ...o })),
    xmlSeq: 0,
    snapshots: new Map(),
    customExecute,
    failRestore,
  }
  const makeXml = () => {
    const xml = `<geogebra><construction seq="${++state.xmlSeq}"/></geogebra>`
    state.snapshots.set(xml, state.objects.map(o => ({ ...o })))
    return xml
  }
  state.captureBoard = () => makeXml()
  state.restoreBoard = xml => {
    state.restores.push(xml)
    if (state.failRestore) throw new Error('XML 损坏')
    const saved = state.snapshots.get(xml)
    assert.ok(saved, `unknown snapshot xml: ${xml}`)
    state.objects = saved.map(o => ({ ...o }))
  }

  globalThis.__txFixture = state
  globalThis.window = { location: { origin: 'http://localhost' } }
  const originalFetch = globalThis.fetch
  globalThis.fetch = async (_url, init) => {
    state.requests.push(JSON.parse(init.body))
    const reply = replies.shift()
    assert.ok(reply, `unexpected extra model request #${state.requests.length}`)
    const deltas = reply.toolCalls
      ? reply.toolCalls.map((call, index) => ({
          tool_calls: [{ index, id: `call_${state.requests.length}_${index}`, type: 'function', function: { name: call.name, arguments: JSON.stringify(call.args) } }],
        }))
      : [{ content: reply.text }]
    const events = deltas.map(delta => ({ id: 'tx', created: 1, model: 'test', choices: [{ index: 0, delta, finish_reason: null }] }))
    events.push({ id: 'tx', created: 1, model: 'test', choices: [{ index: 0, delta: {}, finish_reason: reply.toolCalls ? 'tool_calls' : 'stop' }] })
    return sseStream(events)
  }

  const boardMock = `
    export const listObjects = () => globalThis.__txFixture.objects
    export const executeCommands = commands => {
      globalThis.__txFixture.executions.push(commands)
      if (globalThis.__txFixture.customExecute) return globalThis.__txFixture.customExecute(commands, globalThis.__txFixture)
      return { results: commands.map(command => ({ command, status: 'ok', labels: [], error: null })), objects: listObjects(), hint: '' }
    }
    export const deleteObjects = names => ({ deleted: [], missing: names })
    export const getBoardView = () => ({ width: 800, height: 600, xMin: -5, xMax: 5, yMin: -4, yMax: 4 })
    export const setBoardView = () => true
    export const fitBoard = () => {}
    ${supportsRestore ? `
      export const captureBoard = () => globalThis.__txFixture.captureBoard()
      export const restoreBoard = xml => globalThis.__txFixture.restoreBoard(xml)
    ` : ''}
  `

  const { runTurn } = await loadTs('src/chat.ts', {
    mocks: { './pb': 'export const authToken = () => ""', './board': boardMock, ...extraMocks },
  })
  try {
    state.answer = await runTurn({
      mode,
      model: 'test',
      messages,
      signal: new AbortController().signal,
      onText() {},
      onReport: report => state.reports.push(report),
      onActivity: activity => state.activities.push(activity),
      onFinish: meta => { state.finish = meta },
    })
    return state
  } finally {
    globalThis.fetch = originalFetch
    delete globalThis.__txFixture
  }
}

test('auto-rollback restores pre-batch XML snapshot on cascade deletion and intercepts identical retry', async () => {
  const initialObjects = [
    { name: 'tri', type: 'triangle', command: 'Polygon(A,B,C)', value: '6' },
    { name: 'a', type: 'segment', command: 'Segment', value: '3' },
    { name: 'b', type: 'segment', command: 'Segment', value: '4' },
    { name: 'c', type: 'segment', command: 'Segment', value: '5' },
  ]
  const state = await transactionalFixture([
    { toolCalls: [{ name: 'applyCommands', args: { commands: ['c = Circle(O, A)'] } }] },
    { toolCalls: [{ name: 'applyCommands', args: { commands: ['c = Circle(O, A)'] } }] },
    { toolCalls: [{ name: 'applyCommands', args: { commands: ['c1 = Circle(O, A)'] } }] },
    { text: '已改名为 c1，原三角形完整保留。' },
  ], {
    initialObjects,
    customExecute(commands, st) {
      if (commands[0].startsWith('c =')) {
        st.objects = st.objects.filter(o => o.name !== 'tri')
        st.objects.push({ name: 'c', type: 'circle', command: commands[0], value: 'x^2+y^2=4' })
        return {
          results: [{ command: commands[0], status: 'ok', labels: ['c'], error: null, value: 'x^2+y^2=4' }],
          objects: [...st.objects],
          warnings: ['命令「c = Circle(O, A)」导致原有对象 tri 意外消失（可能因标签与多边形自动生成的边名 a、b、c 等冲突被覆盖触发级联删除）。'],
          hint: '级联删除',
        }
      }
      st.objects.push({ name: 'c1', type: 'circle', command: commands[0], value: 'x^2+y^2=4' })
      return {
        results: [{ command: commands[0], status: 'ok', labels: ['c1'], error: null, value: 'x^2+y^2=4' }],
        objects: [...st.objects],
        hint: '',
      }
    },
  })

  assert.equal(state.restores.length, 1)
  assert.equal(state.executions.length, 2, 'identical colliding batch must be intercepted after auto-rollback')
  assert.ok(state.objects.some(o => o.name === 'tri'), 'tri must survive after rollback and rename')
  assert.ok(state.objects.some(o => o.name === 'c1'))
  assert.ok(state.reports[0].objects.some(o => o.name === 'tri'), 'onReport must deliver post-rollback objects to UI')
  assert.equal(state.reports[0].results[0].status, 'rolledBack')
  assert.equal(state.reports[1].results[0].status, 'ok')

  const firstTool = JSON.parse(state.requests[1].messages.find(m => m.role === 'tool').content)
  assert.equal(firstTool.rolledBack, true)
  assert.equal(firstTool.audit.rolledBack, true)
  assert.equal(firstTool.audit.createdCount, 0)
  assert.match(firstTool.hint, /原子回滚/)
  assert.match(firstTool.hint, /c1|circ/)
  assert.ok(firstTool.objects.some(o => o.name === 'tri'))
  assert.ok(state.finish.steps.some(step => /自动回滚/.test(step)))
  assert.ok(state.activities.some(a => a.phase === 'retrying' && /自动回滚/.test(a.label)))
})

test('failed restoreBoard during cascade deletion degrades safely with rolledBack: false', async () => {
  const state = await transactionalFixture([
    { toolCalls: [{ name: 'applyCommands', args: { commands: ['c = Circle(O, A)'] } }] },
    { text: '回滚失败，请手动核对。' },
  ], {
    failRestore: true,
    initialObjects: [{ name: 'tri', type: 'triangle', command: 'Polygon(A,B,C)', value: '6' }],
    customExecute(commands, st) {
      st.objects = []
      return {
        results: [{ command: commands[0], status: 'ok', labels: ['c'], error: null, value: 'x^2+y^2=4' }],
        objects: [],
        warnings: ['原有对象 tri 意外消失'],
        hint: '请重建',
      }
    },
  })

  const toolResult = JSON.parse(state.requests[1].messages.find(m => m.role === 'tool').content)
  assert.equal(toolResult.rolledBack, false)
  assert.equal(toolResult.audit.rolledBack, false)
  assert.ok(state.finish.steps.some(step => /自动回滚失败/.test(step)))
})

test('undoLastBatch restores previous XML snapshot, bumps boardRevision, and clears stale failure state', async () => {
  let step = 0
  const state = await transactionalFixture([
    { toolCalls: [{ name: 'applyCommands', args: { commands: ['A = (0, 0)', 'BAD(1)'] } }] },
    { toolCalls: [{ name: 'undoLastBatch', args: {} }] },
    { toolCalls: [{ name: 'applyCommands', args: { commands: ['A = (0, 0)', 'BAD(1)'] } }] },
    { toolCalls: [{ name: 'undoLastBatch', args: {} }] },
    { text: '已回滚至初始空画板。' },
  ], {
    customExecute(commands, st) {
      step += 1
      st.objects.push({ name: 'A', type: 'point', command: 'A = (0, 0)', value: '(0, 0)' })
      return {
        results: [
          { command: 'A = (0, 0)', status: 'ok', labels: ['A'], error: null, value: '(0, 0)' },
          { command: 'BAD(1)', status: 'failed', labels: [], error: '语法错误' },
        ],
        objects: [...st.objects],
        hint: '失败',
      }
    },
  })

  assert.equal(step, 2, 'boardRevision bump on undoLastBatch must allow clean retry on restored state')
  assert.equal(state.restores.length, 2)
  assert.equal(state.objects.length, 0, 'undoLastBatch must restore initial empty snapshot')
  assert.deepEqual(state.reports.at(-1).results.map(item => item.status), ['rolledBack', 'failed'])
  assert.deepEqual(state.reports.at(-1).objects, [])
  assert.doesNotMatch(state.answer, /部分命令未成功/, 'stale failure banner must be cleared after restoring pre-failure state')
  const undoPayload = JSON.parse(state.requests[2].messages.filter(m => m.role === 'tool')[1].content)
  assert.equal(undoPayload.undone, true)
  assert.equal(undoPayload.remainingSnapshots, 0)
  assert.match(undoPayload.restoredFrom, /第 1 步/)
  assert.ok(state.finish.steps.includes('撤销上一步：已回滚至执行前画板快照'))
})

test('undoLastBatch gracefully handles empty stack, missing restoreBoard, and honors AbortSignal', async () => {
  const empty = await transactionalFixture([
    { toolCalls: [{ name: 'undoLastBatch', args: {} }] },
    { text: '无快照可撤销。' },
  ])
  const emptyPayload = JSON.parse(empty.requests[1].messages.find(m => m.role === 'tool').content)
  assert.equal(emptyPayload.undone, false)
  assert.match(emptyPayload.reason, /没有可撤销/)

  const unsupported = await transactionalFixture([
    { toolCalls: [{ name: 'undoLastBatch', args: {} }] },
    { text: '不支持回滚。' },
  ], { supportsRestore: false })
  const unsupPayload = JSON.parse(unsupported.requests[1].messages.find(m => m.role === 'tool').content)
  assert.equal(unsupPayload.undone, false)
  assert.match(unsupPayload.reason, /不支持/)

  // Non-graphics mode does not register undoLastBatch.
  const sci = await transactionalFixture([{ text: 'ok' }], { mode: 'scientific' })
  assert.ok(!sci.requests[0].tools.some(t => t.function.name === 'undoLastBatch'))

  // Aborted AbortSignal must throw AbortError before any restoreBoard mutation.
  let restored = 0
  let capturedTools = null
  globalThis.__abortTx = { restore: () => { restored += 1 } }
  globalThis.window = { location: { origin: 'http://localhost' } }
  const { runTurn } = await loadTs('src/chat.ts', {
    mocks: {
      '@ai-sdk/openai-compatible': 'export const createOpenAICompatible = () => ({ chatModel: () => ({}) })',
      ai: `
        export const tool = o => o
        export const stepCountIs = () => () => false
        export const streamText = opts => {
          globalThis.__abortTx.tools = opts.tools
          return { fullStream: (async function* () {})(), text: Promise.resolve('完成') }
        }
      `,
      './pb': 'export const authToken = () => ""',
      './board': `
        export const listObjects = () => []
        export const executeCommands = () => ({ results: [], objects: [], hint: '' })
        export const captureBoard = () => '<geogebra><construction/></geogebra>'
        export const restoreBoard = () => { globalThis.__abortTx.restore() }
      `,
    },
  })
  const controller = new AbortController()
  await runTurn({ mode: 'geometry', model: 'test', messages: [], signal: controller.signal, onText() {}, onReport() {} })
  capturedTools = globalThis.__abortTx.tools
  controller.abort()
  await assert.rejects(() => capturedTools.undoLastBatch.execute({}), { name: 'AbortError' })
  assert.equal(restored, 0)
  delete globalThis.__abortTx
})

test('applyCommands audit summarizes created values, counts undefined results, and caps large batches', async () => {
  const manyLabels = Array.from({ length: 20 }, (_, i) => `P${i}`)
  const state = await transactionalFixture([
    { toolCalls: [{ name: 'applyCommands', args: { commands: ['build()', 'bad()'] } }] },
    { text: '已核对 audit。' },
  ], {
    customExecute(_commands, st) {
      st.objects = manyLabels.map((name, i) => ({
        name,
        type: 'point',
        command: name,
        value: i === 2 ? '?' : i === 5 ? '(1, ?)' : i === 8 ? 'NaN' : `(${i}, 0)`,
      }))
      return {
        results: [
          { command: 'build()', status: 'ok', labels: manyLabels, error: null, value: null },
          { command: 'bad()', status: 'failed', labels: [], error: '错误' },
        ],
        objects: [...st.objects],
        hint: '有失败',
      }
    },
  })

  const payload = JSON.parse(state.requests[1].messages.find(m => m.role === 'tool').content)
  assert.equal(payload.audit.createdCount, 20)
  assert.equal(payload.audit.created.length, 16)
  assert.equal(payload.audit.omittedCreated, 4)
  assert.deepEqual(payload.audit.created[0], { name: 'P0', value: '(0, 0)' })
  assert.deepEqual(payload.audit.created[2], { name: 'P2', value: '?' })
  assert.equal(payload.audit.failedCount, 1)
  assert.equal(payload.audit.undefinedCount, 3)
  assert.equal(payload.audit.rolledBack, false)
})

test('tool-input-start emits distinct Chinese activity labels per tool and respects mode', async () => {
  const activities = []
  const streamParts = [
    { type: 'tool-input-start', id: '1', toolName: 'inspectBoard' },
    { type: 'tool-input-start', id: '2', toolName: 'deleteObjects' },
    { type: 'tool-input-start', id: '3', toolName: 'setBoardView' },
    { type: 'tool-input-start', id: '4', toolName: 'undoLastBatch' },
    { type: 'tool-input-start', id: '5', toolName: 'applyCommands' },
    { type: 'tool-input-start', id: '6' },
  ]
  globalThis.__telemetryParts = streamParts
  globalThis.window = { location: { origin: 'http://localhost' } }
  const { runTurn } = await loadTs('src/chat.ts', {
    mocks: {
      '@ai-sdk/openai-compatible': 'export const createOpenAICompatible = () => ({ chatModel: () => ({}) })',
      ai: `
        export const tool = o => o
        export const stepCountIs = () => () => false
        export const streamText = () => ({
          fullStream: (async function* () { for (const p of globalThis.__telemetryParts) yield p })(),
          text: Promise.resolve('完成'),
        })
      `,
      './pb': 'export const authToken = () => ""',
      './board': 'export const listObjects = () => []; export const executeCommands = () => ({ results: [], objects: [], hint: "" })',
    },
  })
  await runTurn({
    mode: 'geometry',
    model: 'test',
    messages: [],
    signal: new AbortController().signal,
    onText() {},
    onActivity: activity => activities.push(activity),
    onReport() {},
  })
  const toolLabels = activities.filter(a => a.phase === 'tool').map(a => a.label)
  assert.deepEqual(toolLabels, [
    '正在查看画板对象与视图…',
    '正在准备清理指定对象…',
    '正在准备调整画板视图…',
    '正在准备回滚上一步作图…',
    '正在生成第 1 步作图命令…',
    '正在生成第 1 步作图命令…',
  ])

  const sciActivities = []
  globalThis.__telemetryParts = [{ type: 'tool-input-start', id: '1', toolName: 'applyCommands' }]
  await runTurn({
    mode: 'scientific',
    model: 'test',
    messages: [],
    signal: new AbortController().signal,
    onText() {},
    onActivity: activity => sciActivities.push(activity),
    onReport() {},
  })
  assert.equal(sciActivities.find(a => a.phase === 'tool').label, '正在生成第 1 步计算命令…')
  delete globalThis.__telemetryParts
})
