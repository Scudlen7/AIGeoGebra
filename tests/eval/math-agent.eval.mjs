// FROZEN BENCHMARK FILE — DO NOT MODIFY OR WEAKEN DURING EVOLUTIONARY ITERATION ROUNDS.
// Evaluates AI Math Agent capabilities (Policy, Multi-Tool Loop, Proxy/Security, Prompt/Context)
// deterministically and emits a scored JSON report (0-100).

import assert from 'node:assert/strict'
import { loadTs } from '../load-ts.mjs'
import { mathCases } from '../math-cases.mjs'
import { hardMathCases } from './hard-math-cases.mjs'

const checks = []

function defineCheck(id, category, weight, title, fn) {
  checks.push({ id, category, weight, title, fn })
}

async function createMockBoardEnv(mode = 'geometry', extraApi = {}) {
  const board = await loadTs('src/board.ts')
  const { modeDefinition } = await loadTs('src/modes.ts')
  const objects = new Map()
  const types = new Map()
  const values = new Map()
  const styles = []
  let view = { width: 800, height: 600, xMin: -5, yMin: -4, invXscale: 0.0125, invYscale: 0.0125 }
  let xml = '<geogebra><probabilityCalculator><distribution type="0" isCumulative="false" isOverlayActive="false" parameters="0,1"/><interval mode="0" low="0" high="1"/></probabilityCalculator><construction/></geogebra>'
  let autoIndex = 0
  const fake = {
    setErrorDialogsActive() {},
    evalCommandCAS: () => '2',
    setSize() {},
    setPerspective() {},
    setRounding() {},
    getXML: () => xml,
    setXML: (next) => { xml = next },
    getAllObjectNames: () => [...objects.keys()],
    getObjectNumber: () => objects.size,
    getObjectName: (i) => [...objects.keys()][i] || '',
    getObjectType: (name) => types.get(name) || 'numeric',
    getCommandString: (name) => objects.get(name) || '',
    getValueString: (name) => {
      if (values.has(name)) return `${name} = ${values.get(name)}`
      return objects.get(name) || ''
    },
    getValue: (name) => {
      const raw = values.get(name) ?? (objects.get(name) || '').split('=')[1]
      const num = Number(raw)
      return Number.isFinite(num) ? num : NaN
    },
    getXcoord: () => 0,
    getYcoord: () => 0,
    getViewProperties: () => JSON.stringify(view),
    setCoordSystem: (left, right, bottom, top) => {
      view = { width: 800, height: 600, xMin: left, yMin: bottom, invXscale: (right - left) / 800, invYscale: (top - bottom) / 600 }
    },
    showAllObjects: () => {},
    deleteObject: (name) => {
      const existed = objects.delete(name)
      types.delete(name)
      values.delete(name)
      return existed
    },
    setLineStyle: (...a) => styles.push(['setLineStyle', ...a]),
    setLineThickness: (...a) => styles.push(['setLineThickness', ...a]),
    setColor: (...a) => styles.push(['setColor', ...a]),
    setCaption: (...a) => styles.push(['setCaption', ...a]),
    setLabelStyle: (...a) => styles.push(['setLabelStyle', ...a]),
    setLabelVisible: (...a) => styles.push(['setLabelVisible', ...a]),
    setFilling: (...a) => styles.push(['setFilling', ...a]),
    setPointSize: (...a) => styles.push(['setPointSize', ...a]),
    setAnimating: (...a) => styles.push(['setAnimating', ...a]),
    startAnimation: () => styles.push(['startAnimation']),
    stopAnimation: () => styles.push(['stopAnimation']),
    reset: () => { objects.clear(); types.clear(); values.clear() },
    evalCommand(command) {
      if (typeof extraApi.onEval === 'function') {
        const custom = extraApi.onEval(command, { objects, types, values })
        if (custom !== undefined) return custom
      }
      const assign = command.match(/^\s*([A-Za-z][A-Za-z0-9_]*)\s*(?:\([^)]*\))?\s*[:=]\s*(.+)$/)
      if (assign) {
        objects.set(assign[1], command)
        types.set(assign[1], /^\(.*\)$/.test(assign[2].trim()) ? 'point' : 'numeric')
        return true
      }
      const call = command.match(/^\s*([A-Za-z][A-Za-z0-9_]*)\s*\(/)
      if (call) {
        const autoLabel = `Auto${++autoIndex}`
        objects.set(autoLabel, command)
        types.set(autoLabel, 'point')
        return true
      }
      return false
    },
    ...extraApi.api,
  }
  globalThis.document = {
    createElement: () => ({ style: {}, remove() {} }),
    querySelector: () => null,
  }
  globalThis.window = {
    setTimeout,
    clearTimeout,
    GGBApplet: class {
      constructor(p) { this.p = p }
      inject() { this.p.appletOnLoad(fake) }
      setHTML5Codebase() {}
    },
  }
  const def = modeDefinition(mode)
  await board.mountBoard({ appendChild() {}, clientWidth: 900, clientHeight: 600 }, def.applet)
  return { board, fake, objects, types, values, styles, getView: () => view, getXml: () => xml }
}

// ============================================================================
// Category A: Command Policy, Math Syntax & Pre-Execution Diagnosis (25 pts)
// ============================================================================

defineCheck('A1', 'policy', 3, 'Unicode math operators/symbols normalize cleanly without corrupting captions', async () => {
  const { board, styles } = await createMockBoardEnv('geometry')
  const r1 = board.executeCommands([
    'A ＝ (0， －2)',
    'B = (3, 4)',
    's = Segment(A, B)',
    'SetCaption(s, "长度 ＝ 2×3，π ≈ 3.14")',
  ], 'geometry')
  assert.ok(r1.results.every(r => r.status === 'ok'), JSON.stringify(r1.results))
  assert.equal(r1.results[0].command, 'A = (0, -2)')
  assert.ok(styles.some(call => call[0] === 'setCaption' && call[2] === '长度 ＝ 2×3，π ≈ 3.14'), 'String literal inside SetCaption must be preserved verbatim')

  const { board: sci } = await createMockBoardEnv('scientific')
  const r2 = sci.executeCommands(['a ＝ 2 × 3 － 4 ÷ 2 ＋ sin(π / 6)'], 'scientific', { angleUnit: 'radian', enforceAngle: true })
  assert.equal(r2.results[0].status, 'ok', JSON.stringify(r2.results))
  assert.equal(r2.results[0].command, 'a = 2 * 3 - 4 / 2 + sin(pi / 6)')
})

defineCheck('A2', 'policy', 4, '3D policy allows rich solid/perpendicular commands while blocking 2D points & non-3D commands', async () => {
  const { commandProblem } = await loadTs('src/policy.ts')
  const known = new Set(['A', 'B', 'C', 'D', 'pl', 'c'])
  for (const okCmd of [
    'box = Cube(A, B, C)',
    'tet = Tetrahedron(A, B, C)',
    'perp = PerpendicularLine(D, pl)',
    'ppl = PerpendicularPlane(D, perp)',
    'par = ParallelLine(D, perp)',
    'v = Vector(A, B)',
    'cir = Circle(A, 2, pl)',
    'Delete(c)',
  ]) {
    assert.equal(commandProblem('3d', okCmd, { known }), null, `Expected 3D command allowed: ${okCmd}`)
  }
  assert.notEqual(commandProblem('3d', 'P = (1, 2)', { known }), null, '2D point must be rejected in 3D')
  assert.notEqual(commandProblem('3d', 'f(x) = x^2', { known }), null, '1-var function must be rejected in 3D')
  assert.notEqual(commandProblem('3d', 'p = Normal(0, 1, 1.96, true)', { known }), null, 'Probability cmd must be rejected in 3D')
})

defineCheck('A3', 'policy', 3, 'Implicitly labeled unassigned commands producing ? / undefined still trigger warnings', async () => {
  const { board } = await createMockBoardEnv('geometry', {
    onEval(cmd, { objects, types, values }) {
      if (cmd.startsWith('Intersect(')) {
        objects.set('A', cmd)
        types.set('A', 'point')
        values.set('A', '?')
        return true
      }
      return undefined
    },
  })
  board.executeCommands(['c1 = Circle((0,0), 1)', 'c2 = Circle((5,0), 1)'], 'geometry')
  const report = board.executeCommands(['Intersect(c1, c2)'], 'geometry')
  assert.equal(report.results[0].status, 'ok')
  assert.ok(report.warnings && report.warnings.length >= 1, 'Unassigned command creating ? object must emit warning')
  assert.match(report.hint, /未定义/)
})

defineCheck('A4', 'policy', 3, 'Drawing controls support 3-digit hex, named colors, SetFilling, and SetPointSize', async () => {
  const { board, styles } = await createMockBoardEnv('geometry')
  board.executeCommands(['A = (0,0)', 'B = (2,0)', 'C = (0,2)', 'tri = Polygon(A,B,C)'], 'geometry')
  const report = board.executeCommands([
    'SetColor(tri, "#36f")',
    'SetColor(A, "red")',
    'SetFilling(tri, 0.25)',
    'SetPointSize(A, 6)',
  ], 'geometry')
  assert.ok(report.results.every(r => r.status === 'ok'), JSON.stringify(report.results))
  assert.ok(styles.some(s => s[0] === 'setColor' && s[1] === 'tri' && s[2] === 51 && s[3] === 102 && s[4] === 255))
  assert.ok(styles.some(s => s[0] === 'setColor' && s[1] === 'A' && s[2] === 220 || (s[0] === 'setColor' && s[1] === 'A' && s[2] >= 180 && s[3] <= 80 && s[4] <= 80)))
  assert.ok(styles.some(s => s[0] === 'setFilling' && s[1] === 'tri' && Math.abs(s[2] - 0.25) < 1e-6))
  assert.ok(styles.some(s => s[0] === 'setPointSize' && s[1] === 'A' && s[2] === 6))
  // Out of bounds filling / point size must still fail cleanly
  const badFill = board.executeCommands(['SetFilling(tri, 1.5)'], 'geometry')
  assert.equal(badFill.results[0].status, 'failed')
  const badSize = board.executeCommands(['SetPointSize(A, 20)'], 'geometry')
  assert.equal(badSize.results[0].status, 'failed')
})

defineCheck('A5', 'policy', 3, 'Scientific mode validates angle units, functions, and reserved names accurately', async () => {
  const { commandProblem } = await loadTs('src/policy.ts')
  assert.equal(commandProblem('scientific', 'a = sin(30°)^2 + cos(30°)^2 + ln(e^3)', { angleUnit: 'degree', enforceAngle: true }), null)
  assert.notEqual(commandProblem('scientific', 'a = sin(30)', { angleUnit: 'degree', enforceAngle: true }), null)
  assert.notEqual(commandProblem('scientific', 'a = sin(30°)', { angleUnit: 'radian', enforceAngle: true }), null)
  assert.equal(commandProblem('scientific', 'a = cos(pi/3) + abs(-3.5)', { angleUnit: 'radian', enforceAngle: true }), null)
  assert.notEqual(commandProblem('scientific', 'pi = 3.14', { angleUnit: 'degree', enforceAngle: true }), null)
  assert.notEqual(commandProblem('scientific', 'sin = 1', { angleUnit: 'degree', enforceAngle: true }), null)
})

defineCheck('A6', 'policy', 3, 'Missing-reference detection covers expanded 3D/geometry calls without false positives', async () => {
  const { board } = await createMockBoardEnv('3d')
  board.executeCommands(['A = (0,0,0)', 'B = (2,0,0)', 'C = (0,2,0)'], '3d')
  const miss1 = board.executeCommands(['perp = PerpendicularLine(A, missingPlane)'], '3d')
  assert.equal(miss1.results[0].status, 'failed')
  assert.match(miss1.results[0].error || '', /missingPlane/)
  const miss2 = board.executeCommands(['v = Vector(A, missingPt)'], '3d')
  assert.equal(miss2.results[0].status, 'failed')
  assert.match(miss2.results[0].error || '', /missingPt/)
  // Must not false-positive on zAxis or Sequence local variables
  const okSeq = board.executeCommands(['pl = Plane(A, B, C)', 'perp = PerpendicularLine(A, pl)'], '3d')
  assert.ok(okSeq.results.every(r => r.status === 'ok'), JSON.stringify(okSeq.results))
})

defineCheck('A7', 'policy', 3, 'Probability parser handles two-sided, discrete intervals, right-tail & rejects invalid commands', async () => {
  const { probabilitySelection } = await loadTs('src/probability.ts')
  const twoSided = probabilitySelection(['p = Normal(100, 15, 85, 130)'])
  assert.deepEqual(twoSided, { type: 0, parameters: '100,15', cumulative: false, interval: { mode: '0', low: '85', high: '130' } })
  const discInterval = probabilitySelection(['p = BinomialDist(20, 0.3, 8, true) - BinomialDist(20, 0.3, 3, true)'])
  assert.deepEqual(discInterval, { type: 11, parameters: '20,0.3', cumulative: false, interval: { mode: '0', low: '4', high: '8' } })
  const discRight = probabilitySelection(['p = 1 - BinomialDist(10, 0.5, 5, true)'])
  assert.deepEqual(discRight, { type: 11, parameters: '10,0.5', cumulative: false, interval: { mode: '2', low: '6', high: '6' } })
  const { commandProblem } = await loadTs('src/policy.ts')
  assert.notEqual(commandProblem('probability', 'A = (0, 0)', {}), null)
  assert.equal(commandProblem('probability', 'p = Normal(100, 15, 85, 130)', {}), null)
})

defineCheck('A8', 'policy', 3, 'Chinese commands, unmatched parens, and CAS ? rollback are cleanly diagnosed', async () => {
  const { board } = await createMockBoardEnv('geometry')
  const cn = board.executeCommands(['线段(A, B)'], 'geometry')
  assert.equal(cn.results[0].status, 'failed')
  assert.match(cn.results[0].error || '', /中文/)
  const paren = board.executeCommands(['A = (0, 0'], 'geometry')
  assert.equal(paren.results[0].status, 'failed')
  assert.match(paren.results[0].error || '', /括号/)
  const casEnv = await createMockBoardEnv('cas', {
    onEval(cmd, { objects, values }) {
      if (cmd.includes('Bad')) {
        objects.set('x1', cmd)
        values.set('x1', '?')
        return true
      }
      return undefined
    },
  })
  const casRes = casEnv.board.executeCommands(['x1 = Bad(1)', 'x2 = 1+1'], 'cas')
  assert.deepEqual(casRes.results.map(r => r.status), ['failed', 'skipped'])
  assert.equal(casEnv.objects.has('x1'), false, 'Failed CAS ? object must be deleted')
})

// ============================================================================
// Category B: Multi-Tool Agent Architecture & Self-Healing Loop (35 pts)
// ============================================================================

async function runAgentFixture(replies, { mode = 'geometry', objects = [], prompt = '继续作图', extraBoardMock = '', messages } = {}) {
  const state = {
    requests: [],
    executions: [],
    deletions: [],
    views: [],
    texts: [],
    reports: [],
    activities: [],
    finish: null,
    objects: objects.map(o => ({ ...o })),
  }
  globalThis.__evalAgent = state
  globalThis.window = { location: { origin: 'http://localhost' } }
  const originalFetch = globalThis.fetch
  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(init.body)
    state.requests.push(body)
    const reply = replies.shift()
    assert.ok(reply, `Unexpected extra LLM request #${state.requests.length}`)
    let deltas
    if (reply.toolCalls) {
      deltas = reply.toolCalls.map((tc, index) => ({
        tool_calls: [{ index, id: tc.id || `call_${state.requests.length}_${index}`, type: 'function', function: { name: tc.name, arguments: JSON.stringify(tc.args) } }],
      }))
    } else if (reply.commands) {
      deltas = [{
        tool_calls: [{ index: 0, id: `call_${state.requests.length}`, type: 'function', function: { name: 'applyCommands', arguments: JSON.stringify({ commands: reply.commands }) } }],
      }]
    } else {
      deltas = (reply.chunks || [reply.text]).map(content => ({ content }))
    }
    const events = deltas.map(delta => ({ id: 'eval', created: 1, model: 'eval', choices: [{ index: 0, delta, finish_reason: null }] }))
    events.push({ id: 'eval', created: 1, model: 'eval', choices: [{ index: 0, delta: {}, finish_reason: (reply.toolCalls || reply.commands) ? 'tool_calls' : 'stop' }] })
    return new Response(events.map(e => `data: ${JSON.stringify(e)}\n\n`).join('') + 'data: [DONE]\n\n', {
      headers: { 'content-type': 'text/event-stream' },
    })
  }
  const boardMock = `
    export const listObjects = () => globalThis.__evalAgent.objects
    export const executeCommands = (commands, m, opts) => {
      globalThis.__evalAgent.executions.push({ commands, mode: m, opts })
      if (globalThis.__evalAgent.customExecute) return globalThis.__evalAgent.customExecute(commands, m, opts)
      return { results: commands.map(command => ({ command, status: 'ok', labels: [], error: null })), objects: listObjects(), hint: '' }
    }
    export const deleteObjects = (names) => {
      globalThis.__evalAgent.deletions.push(names)
      const deleted = [], missing = []
      for (const n of names) {
        const idx = globalThis.__evalAgent.objects.findIndex(o => o.name === n)
        if (idx >= 0) { globalThis.__evalAgent.objects.splice(idx, 1); deleted.push(n) }
        else missing.push(n)
      }
      return { deleted, missing, objects: listObjects() }
    }
    export const getBoardView = () => ({ width: 800, height: 600, xMin: -5, xMax: 5, yMin: -4, yMax: 4 })
    export const setBoardView = (bounds) => { globalThis.__evalAgent.views.push(bounds); return true }
    export const fitBoard = () => { globalThis.__evalAgent.views.push('fit') }
    ${extraBoardMock}
  `
  const { runTurn } = await loadTs('src/chat.ts', {
    mocks: {
      './pb': 'export const authToken = () => ""',
      './board': boardMock,
    },
  })
  const controller = new AbortController()
  try {
    state.answer = await runTurn({
      mode,
      model: 'eval-model',
      messages: messages || [{ role: 'user', content: prompt }],
      signal: controller.signal,
      onText: text => state.texts.push(text),
      onActivity: act => state.activities.push(act),
      onFinish: meta => { state.finish = meta },
      onReport: report => state.reports.push(report),
    })
    return state
  } finally {
    globalThis.fetch = originalFetch
  }
}

defineCheck('B1', 'agent', 5, 'Agent exposes a multi-tool closed-loop registry (>= 3 tools including inspect + cleanup/view)', async () => {
  const state = await runAgentFixture([{ text: '画板为空，请描述图形。' }])
  const toolNames = (state.requests[0].tools || []).map(t => t.function?.name || t.name)
  assert.ok(toolNames.includes('applyCommands'), 'Must keep applyCommands')
  assert.ok(toolNames.length >= 3, `Expected >= 3 agent tools, got: ${JSON.stringify(toolNames)}`)
  assert.ok(toolNames.some(n => /inspect|query|list/i.test(n)), `Missing board inspection tool in ${JSON.stringify(toolNames)}`)
  assert.ok(toolNames.some(n => /delete|remove|undo|clean/i.test(n)), `Missing cleanup/delete/undo tool in ${JSON.stringify(toolNames)}`)
})

defineCheck('B2', 'agent', 5, 'Board inspection tool returns exact filtered objects without mutating board or polluting reports', async () => {
  const probe = await runAgentFixture([{ text: 'ok' }])
  const toolNames = (probe.requests[0].tools || []).map(t => t.function?.name || t.name)
  const inspectTool = toolNames.find(n => /inspect|query|list/i.test(n))
  assert.ok(inspectTool, 'No inspection tool exposed')
  const state = await runAgentFixture([
    { toolCalls: [{ name: inspectTool, args: { names: ['A', 'O'] } }] },
    { text: '已核对点 A 与外心 O 的坐标。' },
  ], {
    objects: [
      { name: 'A', type: 'point', command: '(0, 0)', value: '(0, 0)' },
      { name: 'B', type: 'point', command: '(6, 0)', value: '(6, 0)' },
      { name: 'O', type: 'point', command: 'Center[c]', value: '(3, 4)' },
    ],
  })
  assert.equal(state.executions.length, 0, 'Inspection must not run executeCommands')
  assert.equal(state.reports.length, 0, 'Read-only inspection must not emit mutation ConstructionReport')
  const toolMsg = state.requests[1].messages.find(m => m.role === 'tool')
  assert.ok(toolMsg, 'Second turn must receive tool result')
  assert.match(toolMsg.content, /\(3, 4\)/)
})

defineCheck('B3', 'agent', 5, 'Targeted cleanup tool deletes mistaken objects cleanly and reports missing ones safely', async () => {
  const probe = await runAgentFixture([{ text: 'ok' }])
  const toolNames = (probe.requests[0].tools || []).map(t => t.function?.name || t.name)
  const deleteTool = toolNames.find(n => /delete|remove/i.test(n))
  assert.ok(deleteTool, 'No delete/remove tool exposed')
  const state = await runAgentFixture([
    { toolCalls: [{ name: deleteTool, args: { names: ['wrongObj', 'ghostObj'] } }] },
    { text: '已删除误建对象。' },
  ], {
    objects: [
      { name: 'A', type: 'point', command: '(0, 0)', value: '(0, 0)' },
      { name: 'wrongObj', type: 'point', command: '(9, 9)', value: '(9, 9)' },
    ],
  })
  assert.equal(state.objects.some(o => o.name === 'wrongObj'), false, 'wrongObj must be deleted')
  assert.equal(state.objects.some(o => o.name === 'A'), true, 'Unrelated object A must remain')
  const toolMsg = state.requests[1].messages.find(m => m.role === 'tool')
  assert.ok(toolMsg && /wrongObj/.test(toolMsg.content) && /ghostObj/.test(toolMsg.content), 'Tool response must report deleted and missing names')
})

defineCheck('B4', 'agent', 4, 'Failed applyCommands emits structured recovery payload (failedIndex + retryCommands) for incremental self-heal', async () => {
  let step = 0
  const state = await runAgentFixture([
    { commands: ['A=(0,0)', 'BadCmd(A)', 'B=(3,4)'] },
    { commands: ['C=(1,2)', 'B=(3,4)'] },
    { text: '已自动修复并完成。' },
  ])
  // Wait — inject custom failure via a dedicated fixture run
  const originalFetch = globalThis.fetch
  const reqs = []
  const replies = [
    { commands: ['A=(0,0)', 'BadCmd(A)', 'B=(3,4)'] },
    { commands: ['C=(1,2)', 'B=(3,4)'] },
    { text: '已修复完成。' },
  ]
  globalThis.__evalAgent = {
    objects: [],
    executions: [],
    customExecute(commands) {
      step += 1
      if (step === 1) {
        return {
          results: [
            { command: 'A=(0,0)', status: 'ok', labels: ['A'], error: null, value: '(0, 0)' },
            { command: 'BadCmd(A)', status: 'failed', labels: [], error: '未知命令 BadCmd' },
            { command: 'B=(3,4)', status: 'skipped', labels: [], error: null },
          ],
          objects: [{ name: 'A', type: 'point', command: '(0,0)', value: '(0, 0)' }],
          hint: '有命令失败',
        }
      }
      return {
        results: commands.map(c => ({ command: c, status: 'ok', labels: [], error: null })),
        objects: [{ name: 'A', type: 'point', command: '(0,0)', value: '(0, 0)' }],
        hint: '',
      }
    },
  }
  globalThis.fetch = async (_u, init) => {
    reqs.push(JSON.parse(init.body))
    const r = replies.shift()
    const deltas = r.commands
      ? [{ tool_calls: [{ index: 0, id: `c_${reqs.length}`, type: 'function', function: { name: 'applyCommands', arguments: JSON.stringify({ commands: r.commands }) } }] }]
      : [{ content: r.text }]
    const events = deltas.map(delta => ({ id: 'e', created: 1, model: 'e', choices: [{ index: 0, delta, finish_reason: null }] }))
    events.push({ id: 'e', created: 1, model: 'e', choices: [{ index: 0, delta: {}, finish_reason: r.commands ? 'tool_calls' : 'stop' }] })
    return new Response(events.map(e => `data: ${JSON.stringify(e)}\n\n`).join('') + 'data: [DONE]\n\n', { headers: { 'content-type': 'text/event-stream' } })
  }
  const { runTurn } = await loadTs('src/chat.ts', {
    mocks: {
      './pb': 'export const authToken = () => ""',
      './board': `
        export const listObjects = () => globalThis.__evalAgent.objects
        export const executeCommands = (c, m, o) => globalThis.__evalAgent.customExecute(c, m, o)
        export const deleteObjects = () => ({ deleted: [], missing: [], objects: [] })
        export const getBoardView = () => null
        export const setBoardView = () => false
        export const fitBoard = () => {}
      `,
    },
  })
  try {
    await runTurn({ mode: 'geometry', model: 'e', messages: [{ role: 'user', content: '画图' }], signal: new AbortController().signal, onText() {}, onReport() {} })
  } finally { globalThis.fetch = originalFetch }
  const toolContent = JSON.parse(reqs[1].messages.find(m => m.role === 'tool').content)
  assert.ok(
    toolContent.recovery && Array.isArray(toolContent.recovery.remainingCommands) && toolContent.recovery.failedCommand === 'BadCmd(A)',
    `Expected structured recovery metadata with failedCommand & remainingCommands, got keys: ${Object.keys(toolContent).join(', ')}`,
  )
  assert.deepEqual(toolContent.recovery.remainingCommands, ['BadCmd(A)', 'B=(3,4)'])
  assert.ok(state.answer)
})

defineCheck('B5', 'agent', 4, 'Loop detector stops identical repeated failing command batches instead of burning tool budget', async () => {
  const originalFetch = globalThis.fetch
  const reqs = []
  let execCount = 0
  const replies = [
    { commands: ['BadCmd(1)'] },
    { commands: ['BadCmd(1)'] },
    { text: '已识别重复失败并停止。' },
  ]
  globalThis.__evalAgent = { objects: [] }
  globalThis.fetch = async (_u, init) => {
    reqs.push(JSON.parse(init.body))
    const r = replies.shift()
    assert.ok(r)
    const deltas = r.commands
      ? [{ tool_calls: [{ index: 0, id: `c_${reqs.length}`, type: 'function', function: { name: 'applyCommands', arguments: JSON.stringify({ commands: r.commands }) } }] }]
      : [{ content: r.text }]
    const events = deltas.map(delta => ({ id: 'e', created: 1, model: 'e', choices: [{ index: 0, delta, finish_reason: null }] }))
    events.push({ id: 'e', created: 1, model: 'e', choices: [{ index: 0, delta: {}, finish_reason: r.commands ? 'tool_calls' : 'stop' }] })
    return new Response(events.map(e => `data: ${JSON.stringify(e)}\n\n`).join('') + 'data: [DONE]\n\n', { headers: { 'content-type': 'text/event-stream' } })
  }
  globalThis.__evalCount = () => { execCount += 1 }
  const { runTurn } = await loadTs('src/chat.ts', {
    mocks: {
      './pb': 'export const authToken = () => ""',
      './board': `
        export const listObjects = () => []
        export const executeCommands = (commands) => {
          globalThis.__evalCount()
          return { results: commands.map(c => ({ command: c, status: 'failed', labels: [], error: '语法错误' })), objects: [], hint: '有命令失败' }
        }
        export const deleteObjects = () => ({ deleted: [], missing: [], objects: [] })
        export const getBoardView = () => null
        export const setBoardView = () => false
        export const fitBoard = () => {}
      `,
    },
  })
  try {
    await runTurn({ mode: 'geometry', model: 'e', messages: [{ role: 'user', content: '画图' }], signal: new AbortController().signal, onText() {}, onReport() {} })
  } finally { globalThis.fetch = originalFetch }
  assert.equal(execCount, 1, `Duplicate failing batch should be intercepted before executing a second time (executed ${execCount} times)`)
  const secondToolMsg = reqs[2].messages.filter(m => m.role === 'tool').at(-1)
  assert.match(secondToolMsg.content, /重复|相同|已拦截/)
})

defineCheck('B6', 'agent', 4, 'Pseudo-tool markup sanitizer strips DSML, tool_call, function_calls, and <|tool_call|> safely', async () => {
  const { assistantText, toolMarkupStart } = await loadTs('src/assistant-text.ts')
  for (const sample of [
    '思考。<｜DSML｜ invoke name="applyCommands">',
    '准备调用<tool_call>{"name":"applyCommands"}</tool_call>',
    '即将执行<function_calls><invoke name="applyCommands"></invoke></function_calls>',
    '执行：<|tool_call|>applyCommands()',
  ]) {
    assert.ok(toolMarkupStart(sample) >= 0, `Must detect pseudo-tool markup: ${sample}`)
    const clean = assistantText(sample)
    assert.doesNotMatch(clean, /applyCommands|DSML|function_calls|tool_call/)
  }
  assert.equal(assistantText('当 $x < 3$ 且 $y > 1$ 时，$x < y$。'), '当 $x < 3$ 且 $y > 1$ 时，$x < y$。')
})

defineCheck('B7', 'agent', 3, 'Observable telemetry records distinct Chinese steps across multi-tool turn', async () => {
  const probe = await runAgentFixture([{ text: 'ok' }])
  const toolNames = (probe.requests[0].tools || []).map(t => t.function?.name || t.name)
  const inspectTool = toolNames.find(n => /inspect|query|list/i.test(n))
  assert.ok(inspectTool)
  const state = await runAgentFixture([
    { toolCalls: [{ name: inspectTool, args: {} }] },
    { commands: ['A=(0,0)', 'B=(4,0)'] },
    { text: '已检查画板并完成两点构造。' },
  ])
  assert.ok(state.finish && state.finish.steps.length >= 2, `Expected >= 2 recorded steps, got: ${JSON.stringify(state.finish?.steps)}`)
  assert.ok(state.activities.some(a => a.phase === 'tool'))
  assert.ok(state.activities.some(a => a.phase === 'answering'))
})

defineCheck('B8', 'agent', 3, 'Contradictory request clarification & >80-object prioritization remain rock solid', async () => {
  const objects = Array.from({ length: 100 }, (_, i) => ({ name: 'P' + i, type: 'point', command: `(${i},0)`, value: `(${i}, 0)` }))
  const clarify = await runAgentFixture([{ text: '锐角三角形外心必在内部，请确认条件。' }], { objects, prompt: '画锐角三角形外心在外部' })
  assert.equal(clarify.executions.length, 0)
  assert.equal(clarify.requests[0].tool_choice, 'auto')
  const { objectContext } = await loadTs('src/prompt.ts')
  const ctx = objectContext(objects, ['标出 P2 和 P5'])
  assert.equal(ctx.objects.length, 80)
  assert.equal(ctx.omitted, 20)
  assert.ok(ctx.objects.some(o => o.name === 'P2') && ctx.objects.some(o => o.name === 'P99'))
})

defineCheck('B9', 'agent', 2, 'Aborted AbortSignal blocks all tool executions including new tools', async () => {
  const originalFetch = globalThis.fetch
  let toolFns = null
  let mutated = 0
  globalThis.__evalMutate = () => { mutated += 1 }
  const { runTurn } = await loadTs('src/chat.ts', {
    mocks: {
      '@ai-sdk/openai-compatible': 'export const createOpenAICompatible = () => ({ chatModel: () => ({}) })',
      ai: `
        export const tool = o => o
        export const stepCountIs = () => () => false
        export const streamText = opts => {
          globalThis.__evalTools = opts.tools
          return { fullStream: (async function* () {})(), text: Promise.resolve('完成') }
        }
      `,
      './pb': 'export const authToken = () => ""',
      './board': `
        export const listObjects = () => []
        export const executeCommands = () => { globalThis.__evalMutate(); return { results: [], objects: [], hint: '' } }
        export const deleteObjects = () => { globalThis.__evalMutate(); return { deleted: [], missing: [], objects: [] } }
        export const getBoardView = () => null
        export const setBoardView = () => { globalThis.__evalMutate(); return true }
        export const fitBoard = () => { globalThis.__evalMutate() }
      `,
    },
  })
  const controller = new AbortController()
  try {
    await runTurn({ mode: 'geometry', model: 'e', messages: [], signal: controller.signal, onText() {}, onReport() {} })
    toolFns = globalThis.__evalTools
    controller.abort()
    for (const [name, def] of Object.entries(toolFns)) {
      await assert.rejects(() => def.execute({ commands: ['A=(0,0)'], names: ['A'], action: 'fit' }), { name: 'AbortError' }, `Tool ${name} must honor AbortSignal`)
    }
    assert.equal(mutated, 0)
  } finally {
    globalThis.fetch = originalFetch
  }
})

// ============================================================================
// Category C: Server Proxy, Streaming Accounting & Security Hardening (20 pts)
// ============================================================================

defineCheck('C1', 'proxy', 4, '/llm/chat/completions enforces body size bound and rejects non-object JSON roots', async () => {
  const { proxyLlm } = await import('../../functions/_lib/llm.js')
  const env = { LLM_ENABLE_PLATFORM_MODELS: 'true', LLM_BASE_URL: 'https://example.invalid/v1', LLM_API_KEY: 'sk-test', LLM_MODEL: 'm' }
  const originalFetch = globalThis.fetch
  let called = 0
  globalThis.fetch = async () => { called += 1; return Response.json({}) }
  try {
    for (const badBody of ['null', '[]', '"hello"', '123']) {
      const res = await proxyLlm(new Request('https://local.invalid/llm/chat/completions', { method: 'POST', body: badBody }), env)
      assert.equal(res.status, 400, `Expected 400 for root ${badBody}, got ${res.status}`)
    }
    // Streaming oversized payload (>12 MB) must be rejected without calling upstream
    const chunk = new Uint8Array(1024 * 1024)
    let sent = 0
    const hugeStream = new ReadableStream({
      pull(controller) {
        if (sent++ < 13) controller.enqueue(chunk)
        else controller.close()
      },
    })
    const bigRes = await proxyLlm(new Request('https://local.invalid/llm/chat/completions', { method: 'POST', body: hugeStream, duplex: 'half' }), env)
    assert.ok(bigRes.status === 413 || bigRes.status === 400, `Expected 413/400 for >12MB body, got ${bigRes.status}`)
    assert.equal(called, 0, 'Upstream must never be called for invalid or oversized payloads')
  } finally {
    globalThis.fetch = originalFetch
  }
})

defineCheck('C2', 'proxy', 4, 'Anthropic SSE usage accurately merges message_start + message_delta without clobbering prompt tokens', async () => {
  const { forwardModelResponse } = await import('../../functions/_lib/llm.js')
  const originalFetch = globalThis.fetch
  const events = []
  const env = { PB_URL: 'http://pb-c2.invalid', PB_SUPERUSER_EMAIL: 'a', PB_SUPERUSER_PASSWORD: 'b' }
  globalThis.fetch = async (url, opts) => {
    if (url.endsWith('/_superusers/auth-with-password')) return Response.json({ token: 'sup' })
    if (url.endsWith('/usage_events/records')) { events.push(JSON.parse(opts.body)); return Response.json({ id: 'u1' }) }
    return Response.json({})
  }
  const chunks = [
    'event: message_start\ndata: {"type":"message_start","message":{"usage":{"input_tokens":120,"cache_read_input_tokens":30,"cache_creation_input_tokens":10,"output_tokens":1}}}\n\n',
    'event: content_block_delta\ndata: {"type":"content_block_delta","delta":{"text":"hi"}}\n\n',
    'event: message_delta\ndata: {"type":"message_delta","usage":{"input_tokens":0,"output_tokens":42}}\n\n',
    'event: message_stop\ndata: {"type":"message_stop"}\n\n',
  ]
  const upstream = new Response(new ReadableStream({
    start(c) { for (const s of chunks) c.enqueue(new TextEncoder().encode(s)); c.close() },
  }), { status: 200, headers: { 'content-type': 'text/event-stream' } })
  try {
    const res = await forwardModelResponse(upstream, env, { owner: 'u1', model: 'claude-sonnet-4', gateway: false })
    await res.text()
    await new Promise(r => setImmediate(r))
    assert.equal(events.length, 1)
    assert.equal(events[0].promptTokens, 160, `Expected 160 prompt tokens (120+30+10), got ${events[0].promptTokens}`)
    assert.equal(events[0].completionTokens, 42, `Expected 42 completion tokens, got ${events[0].completionTokens}`)
  } finally {
    globalThis.fetch = originalFetch
  }
})

defineCheck('C3', 'proxy', 3, 'testModel enforces POST, redirect:error, and scrubs Bearer/Anthropic/Google API keys', async () => {
  const { testModel } = await import('../../functions/_lib/llm.js')
  const env = { LLM_ENABLE_PLATFORM_MODELS: 'true', LLM_BASE_URL: 'https://example.invalid/v1', LLM_API_KEY: 'sk-ant-secret123', LLM_MODEL: 'm' }
  const getRes = await testModel(new Request('https://local.invalid/api/models/test', { method: 'GET' }), env)
  assert.equal(getRes.status, 405, `GET /api/models/test must return 405, got ${getRes.status}`)

  const originalFetch = globalThis.fetch
  let seenRedirect
  globalThis.fetch = async (_u, opts) => {
    seenRedirect = opts.redirect
    return new Response('Auth failed: Bearer tok_supersecret999 and AIzaSyAbCdEfGhIjKlMnOpQrStUvWxYz12345 and sk-ant-api03-secret', { status: 401 })
  }
  try {
    const res = await testModel(new Request('https://local.invalid/api/models/test', { method: 'POST', body: JSON.stringify({ id: 'm' }) }), env)
    const body = await res.json()
    assert.equal(seenRedirect, 'error', 'testModel upstream fetch must set redirect: error')
    assert.doesNotMatch(body.error, /tok_supersecret999|AIzaSy|sk-ant-api03-secret/, `Sensitive key leaked in error: ${body.error}`)
  } finally {
    globalThis.fetch = originalFetch
  }
})

defineCheck('C4', 'proxy', 3, 'superuserToken deduplicates concurrent cold-start auth and refreshes on PB 401', async () => {
  const { superuserToken, verifyUser } = await import('../../functions/_lib/usage.js')
  const originalFetch = globalThis.fetch
  let authCalls = 0
  let verifyCalls = 0
  const env = { PB_URL: 'http://pb-c4-dedup.invalid', PB_SUPERUSER_EMAIL: 'a@b.c', PB_SUPERUSER_PASSWORD: 'pw' }
  globalThis.fetch = async (url, opts) => {
    if (url.endsWith('/_superusers/auth-with-password')) {
      authCalls += 1
      await new Promise(r => setTimeout(r, 15))
      return Response.json({ token: `sup_${authCalls}` })
    }
    if (url.endsWith('/api/internal/verify-auth')) {
      verifyCalls += 1
      if (opts.headers.authorization === 'sup_1') return new Response('unauthorized', { status: 401 })
      return Response.json({ valid: true, id: 'user_ok' })
    }
    return Response.json({})
  }
  try {
    const tokens = await Promise.all([superuserToken(env), superuserToken(env), superuserToken(env)])
    assert.equal(authCalls, 1, `Expected 1 deduplicated auth call, got ${authCalls}`)
    assert.deepEqual(tokens, ['sup_1', 'sup_1', 'sup_1'])
    // Stale token rejected with 401 should trigger cache invalidation + single retry
    const user = await verifyUser(env, 'u_tok')
    assert.deepEqual(user, { id: 'user_ok' }, 'verifyUser must recover when cached superuser token returns 401')
    assert.equal(authCalls, 2)
    assert.equal(verifyCalls, 2)
  } finally {
    globalThis.fetch = originalFetch
  }
})

defineCheck('C5', 'proxy', 3, 'SSRF & image validation block private networks, metadata IPs, and invalid attachments', async () => {
  const { providerBaseUrl, resolvePublicAddress } = await import('../../server/model-upstream.js')
  const { validImages } = await import('../../functions/_lib/llm.js')
  for (const badUrl of ['http://api.openai.com/v1', 'https://127.0.0.1/v1', 'https://api.openai.com:8443/v1', 'https://user:pass@api.openai.com/v1']) {
    assert.throws(() => providerBaseUrl(badUrl))
  }
  for (const badIp of ['127.0.0.1', '10.0.0.1', '169.254.169.254', '172.16.5.4', '192.168.1.1']) {
    await assert.rejects(() => resolvePublicAddress(new URL('https://example.com'), async () => ({ address: badIp })))
  }
  assert.equal(await resolvePublicAddress(new URL('https://example.com'), async () => ({ address: '93.184.216.34' })), '93.184.216.34')
  assert.equal(validImages([{ role: 'user', content: [{ type: 'image_url', image_url: { url: 'data:image/jpeg;base64,/9j/2Q==' } }] }]), true)
  assert.equal(validImages([{ role: 'user', content: [{ type: 'image_url', image_url: { url: 'http://169.254.169.254/latest/meta-data/' } }] }]), false)
})

defineCheck('C6', 'proxy', 3, 'Stream cancellation propagates to upstream and skips usage recording', async () => {
  const { proxyLlm } = await import('../../functions/_lib/llm.js')
  const originalFetch = globalThis.fetch
  let canceled = false
  let usageRecorded = 0
  const env = { LLM_ENABLE_PLATFORM_MODELS: 'true', LLM_BASE_URL: 'https://example.invalid/v1', LLM_API_KEY: 'sk-test', LLM_MODEL: 'm', PB_URL: 'http://pb-c6.invalid', PB_SUPERUSER_EMAIL: 'a', PB_SUPERUSER_PASSWORD: 'b' }
  globalThis.fetch = async (url) => {
    if (url.endsWith('/_superusers/auth-with-password')) return Response.json({ token: 'sup' })
    if (url.endsWith('/api/internal/verify-auth')) return Response.json({ valid: true, id: 'u1' })
    if (url.endsWith('/usage_events/records')) { usageRecorded += 1; return Response.json({ id: 'e' }) }
    return new Response(new ReadableStream({ cancel() { canceled = true } }), { status: 200, headers: { 'content-type': 'text/event-stream' } })
  }
  try {
    const res = await proxyLlm(new Request('https://local.invalid/llm/chat/completions', {
      method: 'POST',
      headers: { 'x-pb-token': 'tok' },
      body: JSON.stringify({ model: 'm', stream: true, messages: [] }),
    }), env)
    await res.body.cancel()
    await new Promise(r => setImmediate(r))
    assert.equal(canceled, true)
    assert.equal(usageRecorded, 0)
  } finally {
    globalThis.fetch = originalFetch
  }
})

// ============================================================================
// Category D: Prompt Precision & Token Efficiency (20 pts)
// ============================================================================

defineCheck('D1', 'prompt', 3, 'All 6 mode prompts include measured-value fidelity and image/attachment rules', async () => {
  const { systemPrompt } = await loadTs('src/prompt.ts')
  for (const mode of ['geometry', '3d', 'probability', 'scientific', 'graphing', 'cas']) {
    const text = systemPrompt(mode, [])
    assert.match(text, /上传了题图|附件/, `${mode} prompt missing attachment rule`)
    assert.match(text, /value|结果为准|实测|回传值/, `${mode} prompt missing ground-truth value rule`)
  }
})

defineCheck('D2', 'prompt', 3, 'Prompts document multi-tool capabilities while staying compact (<= 2800 chars empty-board)', async () => {
  const { systemPrompt } = await loadTs('src/prompt.ts')
  for (const mode of ['geometry', '3d', 'graphing']) {
    const text = systemPrompt(mode, [])
    assert.ok(text.length <= 2800, `${mode} system prompt bloated: ${text.length} chars > 2800`)
    assert.match(text, /inspectBoard|deleteObjects|setBoardView|fitView/i, `${mode} prompt must document explicit multi-tool names`)
  }
  for (const mode of ['probability', 'scientific', 'cas']) {
    const text = systemPrompt(mode, [])
    assert.ok(text.length <= 2800, `${mode} system prompt bloated: ${text.length} chars > 2800`)
  }
})

defineCheck('D3', 'prompt', 3, 'Scientific/CAS enforce smart calculation and Geometry enforces closure & contradiction checks', async () => {
  const { systemPrompt } = await loadTs('src/prompt.ts')
  assert.match(systemPrompt('scientific', []), /巧算/)
  assert.match(systemPrompt('cas', []), /巧算/)
  const geo = systemPrompt('geometry', [])
  assert.match(geo, /Polygon/)
  assert.match(geo, /锐角三角形且外心在外部/)
})

defineCheck('D4', 'prompt', 3, '3D prompt stays in sync with expanded 3D policy commands (Cube, Tetrahedron, PerpendicularLine)', async () => {
  const { systemPrompt } = await loadTs('src/prompt.ts')
  const { commandProblem } = await loadTs('src/policy.ts')
  const prompt3d = systemPrompt('3d', [])
  for (const cmd of ['Cube', 'Tetrahedron', 'PerpendicularLine', 'PerpendicularPlane']) {
    assert.ok(prompt3d.includes(cmd), `3D prompt missing documented command ${cmd}`)
    assert.equal(commandProblem('3d', `o = ${cmd}(A, B, C)`, { known: new Set(['A', 'B', 'C']) }), null)
  }
})

defineCheck('D5', 'prompt', 3, 'Long conversation histories (>20 turns / huge attachment blocks) are compacted to prevent context blow-up', async () => {
  const hugeAttachment = '[附件文件：exam.pdf（共 10 页）]\n' + '已知函数 f(x) = x^2 + 1。\n'.repeat(1200)
  const longHistory = []
  for (let i = 0; i < 14; i++) {
    longHistory.push({ role: 'user', content: i === 0 ? `第 1 题\n\n${hugeAttachment}` : `追问第 ${i + 1} 步` })
    longHistory.push({ role: 'assistant', content: `这是第 ${i + 1} 轮解答过程。`.repeat(40) })
  }
  longHistory.push({ role: 'user', content: '最后一步：求面积' })
  const state = await runAgentFixture([{ text: '面积已算出。' }], { messages: longHistory })
  const sentMessages = state.requests[0].messages.filter(m => m.role !== 'system')
  const totalChars = sentMessages.reduce((sum, m) => sum + (typeof m.content === 'string' ? m.content.length : JSON.stringify(m.content).length), 0)
  assert.ok(totalChars <= 26000, `Long conversation was not compacted: sent ${totalChars} chars (> 26000)`)
  assert.ok(JSON.stringify(sentMessages.at(-1)).includes('最后一步：求面积'), 'Latest user message must always be preserved intact')
})

defineCheck('D6', 'prompt', 3, 'Object context ranking prioritizes recent references + newest objects without mutating inputs', async () => {
  const { objectContext } = await loadTs('src/prompt.ts')
  const objects = Array.from({ length: 120 }, (_, i) => ({ name: `Obj${i}`, type: 'point', command: `(${i},0)`, value: `(${i}, 0)` }))
  const snapshot = objects.map(o => o.name)
  const ctx = objectContext(objects, ['计算 Obj3 和 Obj12 的距离'])
  assert.deepEqual(objects.map(o => o.name), snapshot, 'Must not mutate caller array')
  assert.equal(ctx.objects.length, 80)
  assert.equal(ctx.omitted, 40)
  assert.ok(ctx.objects.some(o => o.name === 'Obj3'))
  assert.ok(ctx.objects.some(o => o.name === 'Obj12'))
  assert.ok(ctx.objects.some(o => o.name === 'Obj119'))
})

defineCheck('D7', 'prompt', 2, 'All 23 baseline + 12 extended hard math reference command sequences satisfy policy', async () => {
  const { commandProblem } = await loadTs('src/policy.ts')
  for (const fixture of [...mathCases, ...hardMathCases]) {
    const known = new Set()
    for (const command of fixture.commands) {
      const problem = commandProblem(fixture.mode, command, { known, angleUnit: fixture.angleUnit || 'degree', enforceAngle: true })
      assert.equal(problem, null, `${fixture.id} failed policy on "${command}": ${problem}`)
      const label = command.match(/^([A-Za-z][A-Za-z0-9_]*)\s*(?:\([^)]*\))?\s*[:=]/)?.[1]
      if (label) known.add(label)
    }
  }
})

// Execute all checks
const results = []
let earned = 0
let possible = 0
const byCategory = {}

for (const item of checks) {
  possible += item.weight
  byCategory[item.category] ||= { earned: 0, possible: 0, passed: 0, total: 0 }
  byCategory[item.category].possible += item.weight
  byCategory[item.category].total += 1
  const started = Date.now()
  try {
    await item.fn()
    earned += item.weight
    byCategory[item.category].earned += item.weight
    byCategory[item.category].passed += 1
    results.push({ id: item.id, category: item.category, weight: item.weight, passed: true, ms: Date.now() - started, title: item.title })
  } catch (err) {
    results.push({
      id: item.id,
      category: item.category,
      weight: item.weight,
      passed: false,
      ms: Date.now() - started,
      title: item.title,
      error: err instanceof Error ? err.message : String(err),
    })
  }
}

const score = Math.round((earned / possible) * 1000) / 10
const summary = {
  score,
  earned,
  possible,
  passed: results.filter(r => r.passed).length,
  total: results.length,
  categories: byCategory,
  failed: results.filter(r => !r.passed).map(({ id, weight, title, error }) => ({ id, weight, title, error })),
}

if (process.argv.includes('--json')) {
  console.log(JSON.stringify(summary, null, 2))
} else {
  console.log(`\n=== FROZEN MATH AGENT EVAL: ${score} / 100 (${summary.passed}/${summary.total} checks, ${earned}/${possible} pts) ===`)
  for (const [cat, stat] of Object.entries(byCategory)) {
    console.log(`  [${cat.padEnd(6)}] ${stat.earned}/${stat.possible} pts (${stat.passed}/${stat.total} passed)`)
  }
  if (summary.failed.length) {
    console.log('\nFailed checks:')
    for (const f of summary.failed) {
      console.log(`  ✗ ${f.id} (${f.weight} pts) ${f.title}\n      -> ${f.error}`)
    }
  }
}
