import test from 'node:test'
import assert from 'node:assert/strict'
import { readTokens, summarize } from './eval/metrics.mjs'

test('usage is counted once per request and unavailable usage stays unknown', () => {
  const usage = 'data: {"usage":{"prompt_tokens":21,"completion_tokens":3}}\r\n'
  assert.deepEqual(readTokens(usage + usage + 'data: [DONE]'), { input: 21, output: 3 })
  assert.deepEqual(readTokens('{"usage":{"prompt_tokens":0,"completion_tokens":0}}'), { input: 0, output: 0 })
  for (const stream of ['', 'data: {', 'data: {"usage":{"prompt_tokens":21}}', 'data: {"usage":{"prompt_tokens":null,"completion_tokens":0}}']) {
    assert.equal(readTokens(stream), null)
  }
})

test('paired lift counts both directions, including failures and unknown token coverage', () => {
  const ids = ['a', 'b', 'c', 'd', 'e']
  const rows = ids.flatMap((id, i) => ['control', 'full'].map(arm => ({
    id, mode: 'geometry', model: 'm', arm, durationMs: arm === 'full' ? 20 : 10,
    outcome: (arm === 'full' ? i < 3 : [0, 3].includes(i)) ? 'first-pass' : 'failed',
    usage: arm === 'full' && i === 4 ? [{ status: 500 }] : [{ input: 10, output: 3 }],
    toolBatches: 1, retries: [],
  })))
  const { control, full, paired } = summarize(rows, ids)
  assert.deepEqual([control.passed, full.passed, paired.gained, paired.lost, paired.net], [2, 3, 2, 1, 1])
  assert.equal(paired.deltaPp, 20)
  assert.equal(paired.pExact, 1)
  assert.equal(paired.extraMs, 50)
  assert.equal(control.tokens, 65)
  assert.equal(full.requests, 5)
  assert.equal(full.tokens, null)
  assert.equal(full.knownTokens, 52)
  assert.equal(paired.extraTokens, null)
  assert.throws(() => summarize(rows.slice(1), ids), /missing/)
  assert.throws(() => summarize([...rows, rows[0]], ids), /duplicate/)
  assert.throws(() => summarize([{ ...rows[0], model: 'other' }, ...rows.slice(1)], ids), /model/)
  assert.throws(() => summarize([{ ...rows[0], outcome: '' }, ...rows.slice(1)], ids), /outcome/)
  assert.throws(() => summarize([{ ...rows[0], thinking: true }, ...rows.slice(1)], ids), /thinking/)
  const improved = rows.map(row => ({ ...row, outcome: row.arm === 'full' ? 'corrected' : 'failed' }))
  assert.equal(summarize(improved, ids).paired.pExact, 0.0625)
})
