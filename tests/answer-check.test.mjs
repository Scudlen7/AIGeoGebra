import assert from 'node:assert/strict'
import test from 'node:test'
import { loadTs } from './load-ts.mjs'

const objects = [{ name: 'z', type: 'numeric', command: 'u(3)', value: '12.34' }]
const original = '代入得 $z=u(3)=2+4=6$。'
const corrected = '代入函数后得到 $z=u(3)=12.34$。'

async function review(second, answer = original) {
  const requests = [], texts = [], reports = [], finishes = []
  const controller = new AbortController()
  globalThis.window = { location: { origin: 'http://localhost' } }
  globalThis.__reviewObjects = objects
  globalThis.__reviewStream = opts => {
    requests.push(opts)
    if (requests.length > 1) return { text: Promise.resolve().then(() => second(controller)) }
    return {
      fullStream: (async function* () {
        await opts.tools.applyCommands.execute({ commands: ['z=u(3)'] })
        yield { type: 'text-delta', text: answer }
      })(),
      text: Promise.resolve(answer),
    }
  }
  const { runTurn } = await loadTs('src/chat.ts', { mocks: {
    './pb': 'export const authToken = () => ""',
    './board': `
      export const listObjects = () => globalThis.__reviewObjects
      export const executeCommands = ([command]) => ({
        results: [{ command, labels: ['z'], status: 'ok', value: '12.34', error: null }],
        objects: listObjects(), hint: '',
      })
    `,
    ai: `
      export const tool = o => o
      export const stepCountIs = () => () => false
      export const streamText = globalThis.__reviewStream
    `,
  } })
  try {
    const result = await runTurn({
      mode: 'graphing', model: 'test', messages: [{ role: 'user', content: '计算函数值' }],
      signal: controller.signal, onText: t => texts.push(t), onReport: r => reports.push(r),
      onFinish: m => finishes.push(m),
    })
    return { requests, texts, reports, finishes, result }
  } finally {
    delete globalThis.__reviewObjects
    delete globalThis.__reviewStream
  }
}

test('a contradiction gets one text-only review and updates the visible answer once verified', async () => {
  const run = await review(() => corrected)
  assert.equal(run.result, corrected)
  assert.equal(run.requests.length, 2)
  assert.equal(run.requests[1].tools, undefined)
  assert.equal(run.requests[1].maxRetries, 0)
  assert.equal(run.requests[1].temperature, run.requests[0].temperature)
  assert.equal(run.requests[1].abortSignal, run.requests[0].abortSignal)
  assert.deepEqual(run.texts, [original, corrected])
  assert.equal(run.reports.length, 1)
  assert.equal(run.finishes.length, 1)
  assert.equal((await review(() => original, corrected)).requests.length, 1)
})

test('failed, invalid or still contradictory reviews retain the work and identify the actual reading', async () => {
  for (const reply of [() => { throw new Error('offline') }, () => '<tool_call>Delete(P)', () => original, () => '已完成。']) {
    const run = await review(reply)
    assert.equal(run.requests.length, 2)
    assert.ok(run.result.includes(original))
    assert.match(run.result, /12\.34/)
    assert.doesNotMatch(run.result, /Delete/)
    assert.equal(run.finishes.length, 1)
  }
  await assert.rejects(review(controller => { controller.abort(); return corrected }), { name: 'AbortError' })
})

test('a tool-only ending can get a conclusion without another board operation', async () => {
  const completed = await review(() => corrected, '')
  assert.equal(completed.result, corrected)
  assert.equal(completed.reports.length, 1)
  assert.equal(completed.requests[1].tools, undefined)
  assert.ok(completed.requests[1].messages.every(m => m.content))
  const unresolved = await review(() => original, '')
  assert.match(unresolved.result, /未收到最终说明/)
  assert.equal(unresolved.requests.length, 2)
})

test('trial values in a threshold check do not override the final reading', async () => {
  const { answerConflicts } = await loadTs('src/answer-check.ts')
  const board = [{ name: 'k', type: 'numeric', command: '', value: '6' }]
  for (const trial of ['- $k=5$：$P(X>5)>0.1$，不满足。', '在 $k=5$ 时尚未超过。',
    '$k=5$ 不符合要求，故取 $k=6$。', '检验 $k=5$，尚未达到。']) {
    assert.deepEqual(answerConflicts(trial, board), [], trial)
  }
  assert.ok(answerConflicts('所以最小值为 $k=5$。', board).length)
})

test('discrete quantiles provide both CDF bounds using only finite, reconstructed inputs', async () => {
  const { quantileEvidence } = await loadTs('src/probability.ts')
  const calls = []
  const read = expression => {
    calls.push(expression)
    return calls.length === 1 ? 0.6875 : 0.9375
  }
  const summary = quantileEvidence('InverseBinomial[4, 1/2, 0.9]', '3', read)
  assert.deepEqual(calls, ['BinomialDist(4,0.5,2,true)', 'BinomialDist(4,0.5,3,true)'])
  assert.match(summary, /0\.6875.*0\.9375/)
  for (const command of ['InverseNormal(0,1,0.9)', 'InversePoisson(3,Delete(A))',
    'InversePoisson(3,0.9)+1', 'InversePoisson(1/0,0.5)', 'InverseBinomial(4,0.5)']) {
    assert.equal(quantileEvidence(command, '1', read), '')
  }
  assert.equal(calls.length, 2)
  assert.equal(quantileEvidence('InversePoisson(3,0.9)', '?', read), '')
  assert.equal(quantileEvidence('InversePoisson(3,0.9)', '4', () => NaN), '')
  assert.equal(quantileEvidence('InversePascal(3,0.5,0.9)', '4', () => { throw Error('read') }), '')
})

test('direct readings, aliases and conflicting arithmetic are checked as complete expressions', async () => {
  const { answerConflicts } = await loadTs('src/answer-check.ts')
  for (const answer of [
    '$z=9$', '$u(3) = 3\\times3=9$', 'u(3)≈9', '$0.4265-0.1212=0.3054$',
    '$$\\dfrac{1}{2}\\cdot\\frac{3+2}{4}=\\frac{5}{9}$$', '$z=\\frac{1}{7}$',
    '$x\\ge\\frac{\\ln(90/30)}{\\ln 2}\\approx1.92$',
  ]) assert.ok(answerConflicts(answer, objects).length, answer)
})

test('rounding, units, conditionals, unknown values and unsupported formulae are left alone', async () => {
  const { answerConflicts } = await loadTs('src/answer-check.ts')
  for (const answer of [
    '$z\\approx12.3$', '$z=12.3399$', '$z=1234\\%$', '$z=1234\\text{ cm}$', '$z=12+0.34$',
    '$z=2\\sqrt{38}$', '$u(2)=9$', '$z^2=152.28$', '$1+2=3$', '$0.1+0.2=0.3$',
    '$z=3+4i$', '$z=8/0$', '若 $z=8$，则有两个解。', '$2+3=5x$', '$z=8°$', '$z=1.2\\times10^1$',
    '$z=globalThis.x(2)$', '$v=0$', '$w=2$',
    '$z=u(3)=12.34,\\qquad w=2+1=3$', '$z=12.34, y=5$', '$z=12.34; y=2$',
    '此前 $z=8$，现在 $z=12.34$。', '$z=1234$ cm', '$z=1234$%', '令 $z=9$ 作比较。',
  ]) assert.deepEqual(answerConflicts(answer, [...objects,
    { name: 'v', type: 'numeric', command: '', value: '?' },
    { name: 'w', type: 'text', command: '', value: '3' },
  ]), [], answer)
  assert.deepEqual(answerConflicts('$u(3)=8$', [...objects, { ...objects[0], name: 'j', value: '10' }]), [])
})

test('point coordinates and numeric powers are checked without treating estimates or units as exact', async () => {
  const { answerConflicts } = await loadTs('src/answer-check.ts')
  const board = [...objects,
    { name: 'P', type: 'point', command: '', value: '(-1.525, 3)' },
    { name: 'T', type: 'point', command: '', value: '(1, 2, 3)' },
  ]
  for (const answer of ['$P=(1.525,3)$', '$T=(1,2,-3)$', '$2^{4}-1=13$', '$3+4=8=8$',
    '$z=\\sqrt{16}$', '$\\sqrt{3^2+4^2}=6$', '$z=9\\approx9.0$']) {
    assert.ok(answerConflicts(answer, board).length, answer)
  }
  for (const answer of ['$P\\approx(-1.53,\\,3)$', '若 $T=(1,2,5)$，则不共面。', '$P=(t,3)$',
    '$T=(1,2)$', '$2^{4}-1=15$', '$\\sqrt{3^2+4^2}=5$', '$z=1234$ 厘米', '$z=12.340$',
    '$2^3^2=512$', '$1.50\\approx1.5$', '$P=(1,2)$ cm', '$1.4\\approx1.41$',
    '$z=\\mu+k\\sigma=10+1.1701\\times2\\approx12.34$']) {
    assert.deepEqual(answerConflicts(answer, board), [], answer)
  }
})
