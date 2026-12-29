import assert from 'node:assert/strict'
import test from 'node:test'
import { loadTs } from './load-ts.mjs'

async function mountBoardFake(appName = 'geometry') {
  const board = await loadTs('src/board.ts')
  const objects = new Map()
  const types = new Map()
  const values = new Map()
  const fake = {
    setErrorDialogsActive() {},
    setSize() {},
    setPerspective() {},
    setRounding() {},
    getAllObjectNames: () => [...objects.keys()],
    getObjectNumber: () => objects.size,
    getObjectName: i => [...objects.keys()][i] ?? '',
    getObjectType: name => types.get(name) ?? 'object',
    getCommandString: name => objects.get(name) ?? '',
    getValueString: name => values.get(name) ?? `${name} = 1`,
    deleteObject: name => {
      objects.delete(name)
      types.delete(name)
      values.delete(name)
    },
    evalCommand(command) {
      if (command === 'Polygon(A, B, C)') {
        objects.set('tri', command); types.set('tri', 'triangle'); values.set('tri', 'tri = 6')
        for (const edge of ['a', 'b', 'c']) {
          objects.set(edge, `Segment`); types.set(edge, 'segment'); values.set(edge, `${edge} = 3`)
        }
        return true
      }
      if (command === 'c = Circle(O, A)') {
        // Simulate real GeoGebra 5.4 overwriting edge c and cascade-deleting tri.
        objects.delete('tri'); types.delete('tri'); values.delete('tri')
        objects.set('c', command); types.set('c', 'circle'); values.set('c', 'c: x^2+y^2=4')
        return true
      }
      if (command === 'Intersect(f, g)') {
        objects.set('P', command); types.set('P', 'point'); values.set('P', 'P = ?')
        return true
      }
      if (command === 'Delete(a)') {
        fake.deleteObject('a')
        return true
      }
      const match = command.match(/^\s*([A-Za-z][A-Za-z0-9_]*)\s*=/)
      if (!match) return false
      objects.set(match[1], command)
      types.set(match[1], command.includes('Circle') ? 'circle' : 'point')
      values.set(match[1], `${match[1]} = (0, 0)`)
      return true
    },
    reset() { objects.clear(); types.clear(); values.clear() },
  }
  globalThis.window = {
    setTimeout,
    clearTimeout,
    GGBApplet: class {
      constructor(params) { this.params = params }
      inject() { this.params.appletOnLoad(fake) }
      setHTML5Codebase() {}
    },
  }
  globalThis.document = { createElement: () => ({ style: {}, remove() {} }), querySelector: () => null }
  await board.mountBoard({ appendChild() {}, clientWidth: 800, clientHeight: 600 }, {
    appName, showToolBar: true, showAlgebraInput: true,
  })
  return { board, fake, objects, types, values }
}

async function multiToolFixture(replies, { mode = 'geometry', objects = [], messages = [{ role: 'user', content: '继续' }], includeFullBoard = true } = {}) {
  const state = {
    requests: [],
    executions: [],
    deletions: [],
    fits: 0,
    viewSets: [],
    reports: [],
    activities: [],
    finish: null,
    objects: [...objects],
    view: { xMin: -5, xMax: 5, yMin: -4, yMax: 4, width: 800, height: 600 },
  }
  globalThis.__multiToolFixture = state
  globalThis.window = { location: { origin: 'http://localhost' } }
  const original = globalThis.fetch
  globalThis.fetch = async (_url, init) => {
    state.requests.push(JSON.parse(init.body))
    const reply = replies.shift()
    assert.ok(reply, 'unexpected extra model request')
    const deltas = reply.toolCalls
      ? reply.toolCalls.map((call, index) => ({
          tool_calls: [{ index, id: `call_${state.requests.length}_${index}`, type: 'function', function: { name: call.name, arguments: JSON.stringify(call.args) } }],
        }))
      : [{ content: reply.text }]
    const events = deltas.map(delta => ({ id: 't', created: 1, model: 'test', choices: [{ index: 0, delta, finish_reason: null }] }))
    events.push({ id: 't', created: 1, model: 'test', choices: [{ index: 0, delta: {}, finish_reason: reply.toolCalls ? 'tool_calls' : 'stop' }] })
    return new Response(events.map(e => `data: ${JSON.stringify(e)}\n\n`).join('') + 'data: [DONE]\n\n', {
      headers: { 'content-type': 'text/event-stream' },
    })
  }
  const boardMock = includeFullBoard
    ? `
      export const listObjects = () => globalThis.__multiToolFixture.objects
      export const executeCommands = commands => {
        globalThis.__multiToolFixture.executions.push(commands)
        const failCmd = commands.find(c => /BAD/i.test(c))
        if (failCmd) {
          const idx = commands.indexOf(failCmd)
          const results = commands.map((command, i) => ({
            command,
            status: i < idx ? 'ok' : i === idx ? 'failed' : 'skipped',
            labels: i < idx ? ['X' + i] : [],
            error: i === idx ? '语法错误' : null,
          }))
          if (idx > 0) globalThis.__multiToolFixture.objects.push({ name: 'X0', type: 'point', command: commands[0], value: '(0, 0)' })
          return { results, objects: listObjects(), hint: '请修正' }
        }
        return { results: commands.map(command => ({ command, status: 'ok', labels: ['ok1'], error: null })), objects: listObjects(), hint: '' }
      }
      export const deleteObjects = names => {
        globalThis.__multiToolFixture.deletions.push(names)
        const deleted = []
        const missing = []
        for (const n of names) {
          const idx = globalThis.__multiToolFixture.objects.findIndex(o => o.name === n)
          if (idx >= 0) { globalThis.__multiToolFixture.objects.splice(idx, 1); deleted.push(n) }
          else missing.push(n)
        }
        return { deleted, missing }
      }
      export const getBoardView = () => globalThis.__multiToolFixture.view
      export const setBoardView = bounds => {
        globalThis.__multiToolFixture.viewSets.push(bounds)
        globalThis.__multiToolFixture.view = { ...globalThis.__multiToolFixture.view, ...bounds }
        return true
      }
      export const fitBoard = () => { globalThis.__multiToolFixture.fits += 1 }
    `
    : `
      export const listObjects = () => globalThis.__multiToolFixture.objects
      export const executeCommands = commands => {
        globalThis.__multiToolFixture.executions.push(commands)
        return { results: commands.map(command => ({ command, status: 'ok', labels: [], error: null })), objects: listObjects(), hint: '' }
      }
    `
  const { runTurn } = await loadTs('src/chat.ts', { mocks: { './pb': 'export const authToken = () => ""', './board': boardMock } })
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
    globalThis.fetch = original
    delete globalThis.__multiToolFixture
  }
}

test('board detects cascade deletion, type overwrite, unassigned undefined values, and supports view/delete helpers', async () => {
  const { board, fake, objects, types, values } = await mountBoardFake('geometry')
  let view = { width: 800, height: 600, xMin: -4, yMin: -3, invXscale: 0.01, invYscale: 0.01 }
  fake.getViewProperties = () => JSON.stringify(view)
  fake.setCoordSystem = (xMin, xMax, yMin, yMax) => {
    view = { width: 800, height: 600, xMin, yMin, invXscale: (xMax - xMin) / 800, invYscale: (yMax - yMin) / 600 }
  }

  board.executeCommands(['A = (0, 0)', 'B = (4, 0)', 'C = (1, 3)', 'O = (2, 1)', 'Polygon(A, B, C)'], 'geometry')
  const cascade = board.executeCommands(['c = Circle(O, A)'], 'geometry')
  assert.equal(cascade.warnings?.length, 1)
  assert.match(cascade.warnings[0], /tri/)
  assert.match(cascade.warnings[0], /a、b、c/)
  assert.match(cascade.hint, /级联删除|意外消失/)

  // Intentional Delete() must not raise a cascade warning.
  const delReport = board.executeCommands(['Delete(a)'], 'geometry')
  assert.equal(delReport.warnings, undefined)

  // Overwriting an existing object's type without vanishing also warns.
  objects.set('s', 'Segment'); types.set('s', 'segment'); values.set('s', 's = 2')
  const overwrite = board.executeCommands(['s = Circle(O, A)'], 'geometry')
  assert.equal(overwrite.warnings?.length, 1)
  assert.match(overwrite.warnings[0], /segment/)
  assert.match(overwrite.warnings[0], /circle/)

  // Unassigned command creating an undefined object emits a warning.
  objects.set('f', 'x^2+1'); types.set('f', 'function')
  objects.set('g', '0'); types.set('g', 'function')
  const undef = board.executeCommands(['Intersect(f, g)'], 'geometry')
  assert.equal(undef.warnings?.length, 1)
  assert.match(undef.warnings[0], /P/)
  assert.match(undef.warnings[0], /未定义/)

  // deleteObjects & view controls.
  const del = board.deleteObjects(['s', 'ghost', 's'])
  assert.deepEqual(del, { deleted: ['s'], missing: ['ghost'] })
  assert.equal(board.setBoardView({ xMin: 5, xMax: 1, yMin: -2, yMax: 2 }), false)
  assert.equal(board.setBoardView({ xMin: -10, xMax: 10, yMin: -5, yMax: 5 }), true)
  assert.deepEqual(board.getBoardView(), { xMin: -10, xMax: 10, yMin: -5, yMax: 5, width: 800, height: 600 })

  const threeD = await mountBoardFake('3d')
  assert.equal(threeD.board.setBoardView({ xMin: -1, xMax: 1, yMin: -1, yMax: 1 }), false)
  assert.equal(threeD.board.getBoardView(), null)
})

test('multi-tool agent supports inspectBoard, deleteObjects, setBoardView with observable steps and no side effects on inspect', async () => {
  const objects = [
    { name: 'A', type: 'point', command: '(0, 0)', value: '(0, 0)' },
    { name: 'B', type: 'point', command: '(4, 0)', value: '(4, 0)' },
    { name: 'c1', type: 'circle', command: 'Circle[A, 2]', value: 'x^2+y^2=4' },
  ]
  const state = await multiToolFixture([
    { toolCalls: [{ name: 'inspectBoard', args: { type: 'circle', includeView: true } }] },
    { toolCalls: [{ name: 'deleteObjects', args: { names: ['c1', 'missingObj'] } }] },
    { toolCalls: [{ name: 'setBoardView', args: { action: 'bounds', xMin: -2, xMax: 6, yMin: -3, yMax: 5 } }] },
    { toolCalls: [{ name: 'setBoardView', args: { action: 'fit' } }] },
    { text: '已核对并完成调整。' },
  ], { objects })

  assert.equal(state.reports.length, 0, 'inspect/delete/view must not call onReport')
  assert.equal(state.executions.length, 0)
  const inspectPayload = JSON.parse(state.requests[1].messages.find(m => m.role === 'tool').content)
  assert.equal(inspectPayload.total, 3)
  assert.equal(inspectPayload.matched, 1)
  assert.equal(inspectPayload.objects[0].name, 'c1')
  assert.equal(inspectPayload.view.xMin, -5)

  assert.deepEqual(state.deletions, [['c1', 'missingObj']])
  assert.deepEqual(state.viewSets, [{ xMin: -2, xMax: 6, yMin: -3, yMax: 5 }])
  assert.equal(state.fits, 1)
  assert.equal(state.finish.steps.length, 4)
  assert.match(state.finish.steps[0], /查看画板/)
  assert.match(state.finish.steps[1], /清理对象/)
  assert.match(state.finish.steps[2], /调整视图/)
  assert.match(state.finish.steps[3], /自动居中/)

  // Non-graphics mode does not register setBoardView.
  const sci = await multiToolFixture([{ text: 'ok' }], { mode: 'scientific' })
  const toolNames = sci.requests[0].tools.map(t => t.function.name)
  assert.ok(toolNames.includes('applyCommands'))
  assert.ok(toolNames.includes('inspectBoard'))
  assert.ok(toolNames.includes('deleteObjects'))
  assert.ok(!toolNames.includes('setBoardView'))
})

test('a trailing fit request uses the view tool without corrupting the construction log', async () => {
  const apply = (...commands) => ({ toolCalls: [{ name: 'applyCommands', args: { commands } }] })
  const state = await multiToolFixture([apply('area = Area(t1)', 'SetBoardView(fit)'), { text: '面积为 6。' }])
  assert.deepEqual(state.executions, [['area = Area(t1)']])
  assert.equal(state.fits, 1)
  assert.equal(state.reports.length, 1)
  const failed = await multiToolFixture([apply('BAD()', 'setBoardView(fit)'), { text: '未完成' }])
  assert.equal(failed.fits, 0)
  assert.match(failed.answer, /部分命令未成功/)
  const view = await multiToolFixture([apply('setBoardView("fit")'), { text: '已居中' }])
  assert.equal(view.fits, 1)
  assert.equal(view.executions.length, 0)
  assert.equal(view.reports.length, 0)
})

test('a claimed construction needs execution even after inspection or fitting the view', async () => {
  const prompt = '沿用三角形 ABC，连接重心 G 与顶点 A，求 AG 的精确长度，再把图形居中。'
  const messages = [{ role: 'user', content: prompt }]
  const claim = { text: '沿用已有三角形，已连接 AG 并将视图居中。画板回传 AG≈2.108185。' }
  const commands = ['ag=Segment(A,G)', 'len=Distance(A,G)']
  for (const extra of [[], [{ toolCalls: [{ name: 'inspectBoard', args: {} }] }],
    [{ toolCalls: [{ name: 'setBoardView', args: { action: 'fit' } }] }]]) {
    const state = await multiToolFixture([...extra, claim,
      { toolCalls: [{ name: 'applyCommands', args: { commands } }] }, { text: '已连接 AG。' }], { messages })
    assert.deepEqual(state.executions, [commands])
    assert.equal(state.answer, '已连接 AG。')
    assert.equal(state.requests.at(-2).messages.at(-1).content, prompt)
    assert.doesNotMatch(JSON.stringify(state.requests.at(-2).messages), /2\.108185/)
  }
  for (const mode of ['geometry', 'graphing', '3d']) {
    await assert.rejects(multiToolFixture([claim, claim], { mode, messages }), /未执行作图/)
  }
})

test('drawing explanations, existing figures and contradictory requests do not cause duplicate work', async () => {
  for (const [content, text] of [
    ['只解释怎么连接 AG，不用作图。', '连接 A 和 G 即可。'],
    ['如何连接 AG？', '选线段工具，依次点 A 和 G。'],
    ['不要重新画图，连接 AG 的意义是什么？', '它在过顶点 A 的中线上。'],
    ['画出边长为 1、2、4 的三角形。', '两边之和小于第三边，三角形不成立。'],
    ['画一个锐角三角形，外心在三角形外。', '条件矛盾，请确认三角形的类型。'],
    ['把视图居中', '请提供需要显示的范围。'],
    ['连接 AG', '画板上已有线段 AG，无需重复绘制。'],
  ]) {
    const state = await multiToolFixture([{ text }], { messages: [{ role: 'user', content }] })
    assert.equal(state.requests.length, 1)
    assert.equal(state.answer, text)
  }
})

test('unverified calculation follow-ups get one chance to execute, not a second answer from memory', async () => {
  for (const [mode, prompt, command] of [
    ['scientific', '把刚才的结果加上 ln(e)，给出数值。', 's=r+ln(e)'],
    ['cas', '以刚才两个根为上下限，对最初的多项式求定积分。', 'i=Integral(x^2-5*x+6,2,3)'],
    ['probability', '改成至少六次的概率。', 'q=1-BinomialDist(10,0.5,5,true)'],
  ]) {
    const messages = [{ role: 'user', content: '第一题' }, { role: 'assistant', content: '前题已算出' }, { role: 'user', content: prompt }]
    const state = await multiToolFixture([{ text: '结果为 123。' },
      { toolCalls: [{ name: 'applyCommands', args: { commands: [command] } }] }, { text: '核对后的结果。' }], { mode, messages })
    assert.deepEqual(state.executions, [[command]])
    assert.equal(state.answer, '核对后的结果。')
    assert.equal(state.requests.length, 3)
    assert.doesNotMatch(JSON.stringify(state.requests[1].messages), /结果为 123/)
    assert.ok(state.requests[1].messages.some(m => m.content === prompt))
    assert.equal(state.requests[1].messages.at(-1).content, prompt)
  }
})

test('calculator clarification and explanation stay text-only, and retries are bounded', async () => {
  const run = (prompt, ...texts) => multiToolFixture(texts.map(text => ({ text })), {
    mode: 'scientific', messages: [{ role: 'user', content: prompt }],
  })
  assert.equal((await run('算圆面积', '请提供半径或直径。')).requests.length, 1)
  assert.equal((await run('只解释为什么，不要计算', '因为 ln(e) = 1。')).requests.length, 1)
  assert.equal((await run('不用工具，只讲思路', '把 e 的对数化为 ln(e) = 1。')).requests.length, 1)
  assert.equal((await run('1+1，直接给结果', '2', '2')).requests.length, 2)
  const state = await run('计算 1 + 1', '结果为 2。', '1 + 1 = 2。')
  assert.equal(state.requests.length, 2)
  assert.match(state.answer, /未.*计算器.*验证/)
  assert.equal(state.reports.length, 0)
})

test('a follow-up keeps the interruption boundary instead of feeding an unfinished formula as a valid result', async () => {
  const messages = [
    { role: 'user', content: '求解' },
    { role: 'assistant', content: '$$f(x)=', interruption: 'stopped' },
    { role: 'user', content: '只解释思路' },
  ]
  const state = await multiToolFixture([{ text: '先因式分解。' }], { mode: 'cas', messages })
  const previous = state.requests[0].messages.find(message => message.role === 'assistant')
  assert.match(previous.content, /中断/)
  assert.doesNotMatch(previous.content, /f\(x\)=/)
})

test('calculation progress and errors never claim to draw a figure', async () => {
  for (const mode of ['probability', 'scientific', 'cas']) {
    const state = await multiToolFixture([
      { toolCalls: [{ name: 'applyCommands', args: { commands: ['BAD(1)'] } }] },
      { text: '请检查条件。' },
    ], { mode })
    assert.doesNotMatch(state.activities.map(item => item.label).join(''), /作图/)
    assert.match(state.answer, /计算尚未完成/)
  }
})

test('applyCommands attaches structured recovery and intercepts repeated failing batches', async () => {
  const state = await multiToolFixture([
    { toolCalls: [{ name: 'applyCommands', args: { commands: ['BAD(1)', 'C=(1,2)'] } }] },
    { toolCalls: [{ name: 'applyCommands', args: { commands: ['bad (1)', 'C = (1, 2)'] } }] },
    { toolCalls: [{ name: 'applyCommands', args: { commands: ['C=(1,2)'] } }] },
    { text: '已修正并完成。' },
  ])

  assert.equal(state.executions.length, 2, 'repeated identical failing batch must be intercepted before executeCommands')
  const firstTool = JSON.parse(state.requests[1].messages.filter(m => m.role === 'tool')[0].content)
  assert.deepEqual(firstTool.recovery, {
    failedIndex: 0,
    failedCommand: 'BAD(1)',
    error: '语法错误',
    remainingCommands: ['BAD(1)', 'C=(1,2)'],
  })
  const secondTool = JSON.parse(state.requests[2].messages.filter(m => m.role === 'tool')[1].content)
  assert.equal(secondTool.intercepted, true)
  assert.match(secondTool.error, /重复/)
  assert.match(secondTool.error, /已拦截/)
  assert.ok(state.finish.steps.some(step => /拦截重复失败/.test(step)))
})

test('assistant-text strips expanded pseudo-tool markup across chunks without hurting math', async () => {
  const { assistantText, toolMarkupStart } = await loadTs('src/assistant-text.ts')
  for (const sample of [
    '<｜DSML｜ invoke name="applyCommands">Delete(A)</｜DSML｜ invoke>',
    '<tool_call>{"name":"applyCommands"}</tool_call>',
    '<function_calls><invoke name="applyCommands"></invoke></function_calls>',
    '<invoke name="deleteObjects">A</invoke>',
    '<|tool_call|>Delete(A)<|/tool_call|>',
  ]) {
    assert.ok(toolMarkupStart(sample) >= 0, sample)
    const clean = assistantText(`前缀 ${sample}`)
    assert.doesNotMatch(clean, /DSML|tool_call|function_calls|invoke|Delete/)
    assert.match(clean, /未执行/)
  }

  // Streaming chunk splits must hide pending tool markup while streaming math inequalities immediately.
  assert.equal(assistantText('说明。<function_', true), '说明。')
  assert.equal(assistantText('说明。<|tool_', true), '说明。')
  assert.equal(assistantText('说明。<inv', true), '说明。')
  assert.equal(assistantText('说明。<invoke name="a', true), '说明。')
  assert.equal(assistantText('当 $x < 3$', true), '当 $x < 3$')
  assert.equal(assistantText('当 $x < y$ 且 $a < b > c$', false), '当 $x < y$ 且 $a < b > c$')
  assert.equal(assistantText('比较 $a < |y|$', true), '比较 $a < |y|$')
  assert.equal(assistantText('当 $x < i + 1$', true), '当 $x < i + 1$')
})

test('compactChatHistory keeps history under 24,000 chars and preserves latest user turn verbatim', async () => {
  const { compactChatHistory, DEFAULT_HISTORY_CHAR_BUDGET } = await loadTs('src/agent-context.ts')
  const bigAttachment = '题干数据：'.repeat(6000)
  const messages = [
    { role: 'user', content: `历史问题1\n\n[附件文件：old.pdf（共 8 页）]\n${bigAttachment}` },
    { role: 'assistant', content: '解答1：' + '过程'.repeat(4500) },
    { role: 'user', content: '历史问题2' },
    { role: 'assistant', content: '解答2' },
    { role: 'user', content: '最近问题：请画外接圆并标出外心。' },
  ]
  const res = compactChatHistory(messages)
  assert.equal(res.compacted, true)
  assert.ok(res.originalChars > DEFAULT_HISTORY_CHAR_BUDGET)
  assert.ok(res.finalChars <= DEFAULT_HISTORY_CHAR_BUDGET, `got ${res.finalChars}`)
  assert.match(res.turns[0].content, /历史附件正文已精简/)
  assert.equal(res.turns.at(-1).content, '最近问题：请画外接圆并标出外心。')
  assert.equal(res.turns.at(-2).content, '解答2')

  // Extreme multi-turn overflow drops oldest turns and still stays <= 24,000 chars.
  const hugeTurns = Array.from({ length: 45 }, (_, i) => ({
    role: i % 2 === 0 ? 'user' : 'assistant',
    content: `第${i}轮：` + '数学推导'.repeat(250),
  }))
  hugeTurns.push({ role: 'user', content: '最终问题：保留原话。' })
  const dropRes = compactChatHistory(hugeTurns)
  assert.equal(dropRes.compacted, true)
  assert.ok(dropRes.droppedCount > 0)
  assert.ok(dropRes.finalChars <= DEFAULT_HISTORY_CHAR_BUDGET, `got ${dropRes.finalChars}`)
  assert.equal(dropRes.turns.at(-1).content, '最终问题：保留原话。')

  // Short conversations remain untouched.
  const shortRes = compactChatHistory(messages.slice(-2))
  assert.equal(shortRes.compacted, false)
  assert.deepEqual(shortRes.turns, messages.slice(-2))
})

test('systemPrompt stays within 2700 chars for every mode and documents closed-loop tools in graphics modes', async () => {
  const { systemPrompt } = await loadTs('src/prompt.ts')
  for (const mode of ['geometry', '3d', 'graphing', 'cas', 'scientific', 'probability']) {
    const prompt = systemPrompt(mode, [])
    assert.ok(prompt.length <= 2700, `${mode} prompt too long: ${prompt.length}`)
    if (mode === 'geometry' || mode === '3d' || mode === 'graphing') {
      assert.match(prompt, /inspectBoard/)
      assert.match(prompt, /deleteObjects/)
      assert.match(prompt, /setBoardView/)
      assert.match(prompt, /Polygon.*a、b、c/)
    }
    if (mode === 'graphing') assert.match(prompt, /禁用.*Midpoint.*\(A\+B\)\/2/)
  }
})
