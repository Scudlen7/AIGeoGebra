import assert from 'node:assert/strict'
import test from 'node:test'
import { loadTs } from './load-ts.mjs'

async function chatFixture(replies, { objects = [], prompt = '继续作图', image, images, previousResults } = {}) {
  const state = { requests: [], executions: [], texts: [], reports: [], objects }
  globalThis.__chatFixture = state
  globalThis.window = { location: { origin: 'http://localhost' } }
  const original = globalThis.fetch
  globalThis.fetch = async (_url, init) => {
    state.requests.push(JSON.parse(init.body))
    const reply = replies.shift()
    assert.ok(reply, 'unexpected extra model request')
    const deltas = reply.commands
      ? [{ tool_calls: [{ index: 0, id: `call_${state.requests.length}`, type: 'function', function: { name: 'applyCommands', arguments: JSON.stringify({ commands: reply.commands }) } }] }]
      : (reply.chunks || [reply.text]).map(content => ({ content }))
    const events = deltas.map(delta => ({ id: 'test', created: 1, model: 'test', choices: [{ index: 0, delta, finish_reason: null }] }))
    events.push({ id: 'test', created: 1, model: 'test', choices: [{ index: 0, delta: {}, finish_reason: reply.commands ? 'tool_calls' : 'stop' }] })
    return new Response(events.map(event => `data: ${JSON.stringify(event)}\n\n`).join('') + 'data: [DONE]\n\n', { headers: { 'content-type': 'text/event-stream' } })
  }
  const { runTurn } = await loadTs('src/chat.ts', { mocks: {
    './pb': 'export const authToken = () => ""',
    './board': `export const listObjects = () => globalThis.__chatFixture.objects
      export const executeCommands = commands => {
        globalThis.__chatFixture.executions.push(commands)
        return { results: commands.map(command => ({ command, status: 'ok', labels: [], error: null })), objects: listObjects(), hint: '' }
      }`,
  } })
  try {
    state.answer = await runTurn({ mode: 'geometry', model: 'test', messages: [{ role: 'user', content: prompt, image, images }], previousResults, signal: new AbortController().signal,
      onText: text => state.texts.push(text), onReport: report => state.reports.push(report) })
    return state
  } finally { globalThis.fetch = original }
}

test('a large board prioritizes references and new objects on both model requests only', async () => {
  const objects = Array.from({ length: 110 }, (_, i) => ({ name: 'P' + i, type: 'point', command: 'Intersect[d, e]', value: '(1.5, -0.5)' }))
  const state = await chatFixture([{ commands: ['s=Segment(P1,P3)'] }, { text: '已完成。' }], {
    objects, prompt: '继续作图，标出P1', previousResults: [{ command: 'ShowLabel(P7,true)', status: 'ok' }],
  })
  const system = state.requests[0].messages[0].content
  assert.ok(system.includes('P1 | point | Intersect[d, e] = (1.5, -0.5)'))
  assert.match(system, /严禁.*心算/)
  assert.match(system, /P109 \|/)
  assert.match(system, /P7 \|/)
  assert.match(system, /30 个对象未列出/)
  const data = JSON.parse(state.requests[1].messages.find(m => m.role === 'tool').content)
  assert.equal(data.objects.length, 80)
  for (const label of ['P1', 'P3', 'P109']) assert.ok(data.objects.some(o => o.name === label))
  assert.equal(data.omitted, 30)
  assert.equal(state.reports[0].objects.length, 110)
  assert.equal(objects[0].name, 'P0')
})

test('the model can clarify a contradictory request without changing the board', async () => {
  const state = await chatFixture([{ text: '锐角三角形的外心在内部，请确认是否改为钝角三角形。' }])
  assert.equal(state.requests[0].tool_choice, 'auto')
  assert.match(state.requests[0].messages[0].content, /锐角三角形且外心在外部/)
  assert.equal(state.executions.length, 0)
  assert.match(state.answer, /请确认/)
})

test('successful commands do not disable subsequent corrections', async () => {
  const state = await chatFixture([{ commands: ['B=(4,0)'] }, { commands: ['C=(1,3)'] }, { text: '三角形已完成。' }])
  assert.deepEqual(state.executions, [['B=(4,0)'], ['C=(1,3)']])
  assert.equal(state.requests[1].tool_choice, 'auto')
  assert.equal(state.answer, '三角形已完成。')
})

test('split DSML is hidden and retried as a real tool call without repeating earlier commands', async () => {
  const state = await chatFixture([{ commands: ['B=(4,0)'] },
    { chunks: ['需要调整。<', '｜｜DS', 'ML｜｜ invoke name="applyCommands">Delete(A)</｜｜DSML｜｜ invoke>'] },
    { commands: ['C=(1,3)'] }, { text: '调整已完成。' }])
  assert.deepEqual(state.executions, [['B=(4,0)'], ['C=(1,3)']])
  assert.ok(state.texts.every(text => !/DSML|Delete\(A\)|<｜/.test(text)))
  assert.ok(state.requests[2].messages.some(message => message.role === 'tool'))
  assert.equal(state.answer, '调整已完成。')
})

test('repeated invalid tool markup fails clearly and is never executed', async () => {
  await assert.rejects(() => chatFixture([{ text: '<｜｜DSML｜｜ calls>Delete(A)' }, { text: '<tool_call>Delete(A)</tool_call>' }]), /未能返回有效的工具调用/)
  assert.equal(globalThis.__chatFixture.executions.length, 0)
})

test('legacy protocol markup is replaced by a readable notice without damaging ordinary math', async () => {
  const { assistantText } = await loadTs('src/assistant-text.ts')
  const visible = assistantText('准备调整。<｜｜DSML｜｜ calls>Delete(A)</｜｜DSML｜｜ calls>')
  assert.match(visible, /这部分操作未执行/)
  assert.doesNotMatch(visible, /DSML|Delete/)
  assert.equal(assistantText('当 $x < 3$ 时。'), '当 $x < 3$ 时。')
})

test('an empty response cannot claim that construction succeeded', async () => {
  await assert.rejects(() => chatFixture([{ text: '' }]), /本轮未执行作图/)
})

test('a canceled turn cannot execute a late model tool call on the board', async () => {
  const state = { executions: 0 }
  globalThis.__chatTest = state
  globalThis.window = { location: { origin: 'http://localhost' } }
  const { runTurn } = await loadTs('src/chat.ts', { mocks: {
    '@ai-sdk/openai-compatible': 'export const createOpenAICompatible = () => ({ chatModel: () => ({}) })',
    ai: `
      export const tool = options => options
      export const stepCountIs = () => () => false
      export const streamText = options => {
        globalThis.__chatTest.execute = options.tools.applyCommands.execute
        return { fullStream: (async function* () {})(), text: Promise.resolve('请补充要求。') }
      }
    `,
    './board': `
      export const listObjects = () => []
      export const executeCommands = () => { globalThis.__chatTest.executions++; return { results: [], objects: [], hint: '' } }
    `,
    './pb': 'export const authToken = () => ""',
  } })
  const controller = new AbortController()
  await runTurn({ mode: 'geometry', model: 'test', messages: [], signal: controller.signal, onText() {}, onReport() {} })
  controller.abort()
  await assert.rejects(() => state.execute({ commands: ['A=(0,0)'] }), { name: 'AbortError' })
  assert.equal(state.executions, 0)
  delete globalThis.__chatTest
})

test('sends single and multiple uploaded math images as inline model input', async () => {
  const imageA = 'data:image/jpeg;base64,/9j/2Q=='
  const imageB = 'data:image/jpeg;base64,/9j/AA=='
  const single = await chatFixture([{ text: '画出圆。' }], { image: imageA })
  const singleUser = single.requests[0].messages.find(message => message.role === 'user')
  assert.equal(singleUser.content[1].image_url.url, imageA)

  const multi = await chatFixture([{ text: '已分析两张图。' }], { images: [imageA, imageB] })
  const multiUser = multi.requests[0].messages.find(message => message.role === 'user')
  assert.equal(multiUser.content.length, 3)
  assert.equal(multiUser.content[1].image_url.url, imageA)
  assert.equal(multiUser.content[2].image_url.url, imageB)
})

test('scientific and cas prompts prioritize smart calculation and hide internal variable names', async () => {
  const { systemPrompt } = await loadTs('src/prompt.ts')
  for (const mode of ['scientific', 'cas']) {
    const prompt = systemPrompt(mode, [])
    assert.match(prompt, /巧算/)
    assert.match(prompt, /不要在解释中暴露/)
    assert.match(prompt, /上传了题图/)
  }
})

test('thinking mode unlocks reasoning streams, reports activity, and sets low math temperature safely', async () => {
  const state = { requests: [], reasonings: [], activities: [], finish: null }
  globalThis.__chatFixture = state
  globalThis.window = { location: { origin: 'http://localhost' } }
  const original = globalThis.fetch
  const replies = [
    [
      { reasoning_content: '先观察 3.5 和 0.35 的十倍关系。' },
      { tool_calls: [{ index: 0, id: 'call_1', type: 'function', function: { name: 'applyCommands', arguments: '{"commands":["a=3.5*4+0.35*60"]}' } }] },
    ],
    [
      { reasoning_content: '计算器返回 35，直接用提取公因数写出步骤。' },
      { content: '结果为 35。' },
    ],
  ]
  globalThis.fetch = async (_url, init) => {
    state.requests.push(JSON.parse(init.body))
    const deltas = replies.shift()
    const isTool = Boolean(deltas.at(-1)?.tool_calls)
    const events = deltas.map(delta => ({ id: 'test', created: 1, model: 'deepseek-flash', choices: [{ index: 0, delta, finish_reason: null }] }))
    events.push({ id: 'test', created: 1, model: 'deepseek-flash', choices: [{ index: 0, delta: {}, finish_reason: isTool ? 'tool_calls' : 'stop' }] })
    return new Response(events.map(event => `data: ${JSON.stringify(event)}\n\n`).join('') + 'data: [DONE]\n\n', { headers: { 'content-type': 'text/event-stream' } })
  }
  const { runTurn } = await loadTs('src/chat.ts', { mocks: {
    './pb': 'export const authToken = () => ""',
    './board': `export const listObjects = () => []
      export const executeCommands = commands => ({ results: commands.map(command => ({ command, status: 'ok', labels: ['a'], value: '35', error: null })), objects: [], hint: '' })`,
  } })
  try {
    const answer = await runTurn({
      mode: 'scientific', model: 'deepseek-flash', thinking: true,
      messages: [{ role: 'user', content: '计算 3.5*4+0.35*60' }],
      signal: new AbortController().signal,
      onText() {},
      onReasoning: text => state.reasonings.push(text),
      onActivity: activity => state.activities.push(activity),
      onFinish: meta => { state.finish = meta },
      onReport() {},
    })
    assert.equal(answer, '结果为 35。')
    assert.equal(state.requests[0].thinking, undefined)
    assert.equal(state.requests[0].temperature, 0.2)
    assert.match(state.finish.reasoning, /先观察 3\.5 和 0\.35/)
    assert.match(state.finish.reasoning, /提取公因数/)
    assert.ok(state.finish.durationMs >= 100)
    assert.equal(state.finish.steps.length, 1)
    assert.ok(state.activities.some(item => item.phase === 'tool'))
    assert.ok(state.activities.some(item => item.phase === 'answering'))

    // Turning off thinking disables DeepSeek thinking explicitly and keeps low temperature.
    replies.push([{ content: '已完成。' }])
    await runTurn({
      mode: 'scientific', model: 'deepseek-flash', thinking: false,
      messages: [{ role: 'user', content: '1+1' }],
      signal: new AbortController().signal,
      onText() {},
      onReport() {},
    })
    assert.deepEqual(state.requests.at(-1).thinking, { type: 'disabled' })
    assert.equal(state.requests.at(-1).temperature, 0.2)

    // Reasoning-only models like deepseek-reasoner omit temperature when thinking is enabled.
    replies.push([{ content: '已完成。' }])
    await runTurn({
      mode: 'scientific', model: 'deepseek-reasoner', thinking: true,
      messages: [{ role: 'user', content: '1+1' }],
      signal: new AbortController().signal,
      onText() {},
      onReport() {},
    })
    assert.equal(state.requests.at(-1).temperature, undefined)
  } finally { globalThis.fetch = original }
})
