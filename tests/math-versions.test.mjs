import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import test from 'node:test'
import { hardMathCases } from './eval/hard-math-cases.mjs'
import { holdout as v1 } from './eval/holdout.mjs'
import { holdout as v2 } from './eval/holdout-v2.mjs'
import { mathCases } from './math-cases.mjs'
import { loadTs } from './load-ts.mjs'

test('v2 is disjoint from all earlier prompts, balanced by mode and executable under the same policy', async () => {
  const { commandProblem } = await loadTs('src/policy.ts')
  const prompts = new Set([...mathCases, ...hardMathCases, ...v1].map(item => item.prompt))
  assert.equal(new Set(v2.map(item => item.id)).size, 100)
  assert.deepEqual(v2.map(item => item.mode), v1.map(item => item.mode))
  for (const item of v2) {
    assert.ok(!prompts.has(item.prompt), item.id)
    prompts.add(item.prompt)
    assert.ok(item.points || item.values || item.exact, item.id)
    const known = new Set()
    for (const command of item.commands) {
      assert.equal(commandProblem(item.mode, command, { known, angleUnit: item.angleUnit || 'degree', enforceAngle: true }), null, item.id)
      known.add(command.split(/[=:(]/)[0])
    }
  }
  const serialized = JSON.stringify(v2, (_, v) => v instanceof RegExp ? v.source : v)
  assert.equal(createHash('sha256').update(serialized).digest('hex'), '87691a56f968e0e7f41245976d5e86dfab0f71a8663c47187eab6ea8482224f5')
})

test('live comparisons require two versions and regression never runs two arms', () => {
  for (const args of [['--live'], ['--live', '--regression', '--baseline', '.'], ['--baseline', '.']]) {
    // Keep invalid live invocations outside the application root even if argument validation regresses.
    const run = spawnSync(process.execPath, [resolve('tests/eval/compare.mjs'), ...args], {
      cwd: args.includes('--live') ? 'tests' : '.', encoding: 'utf8', timeout: 30000,
    })
    assert.equal(run.status, 1)
    assert.match(run.stderr, /AssertionError.*(baseline|previously recorded|same code)/)
  }
})

test('published pairs have complete case coverage and only categorical labels and counts', async () => {
  const csv = await readFile(new URL('./eval/agent-versions.csv', import.meta.url), 'utf8')
  const [header, ...lines] = csv.trim().split(/\r?\n/)
  const fields = header.split(',')
  const metrics = ['outcome', 'review', 'batches', 'signals', 'failed_followups', 'inspect', 'view',
    'requests', 'usage_received', 'input_known', 'output_known', 'duration_ms']
  assert.deepEqual(fields, ['suite', 'id', ...['baseline', 'candidate'].flatMap(v => metrics.map(k => v + '_' + k))])
  const rows = lines.map(line => line.split(','))
  assert.deepEqual(rows.map(row => row.slice(0, 2)), [
    ...v1.map(f => ['v1', f.id]), ...v2.map(f => ['v2', f.id]),
  ])
  const original = await readFile(new URL('./eval/holdout-v1.csv', import.meta.url), 'utf8')
  const shared = ['outcome', 'batches', 'signals', 'requests', 'input_known', 'output_known', 'duration_ms']
  assert.deepEqual(rows.slice(0, v1.length).map(row => [row[1], ...shared.map(k => row[fields.indexOf('baseline_' + k)])]),
    original.trim().split(/\r?\n/).slice(1).map(line => [line.split(',')[0], ...line.split(',').slice(-7)]))
  for (const row of rows) {
    assert.equal(row.length, fields.length)
    for (const [i, field] of fields.entries()) {
      if (i < 2) continue
      if (field.endsWith('_outcome')) assert.match(row[i], /^(first-pass|multi-step|corrected|retried|failed)$/)
      else if (field.endsWith('_review')) {
        assert.match(row[i], /^(board-fail|ok|precision|formula|ratio|direction|missing|computation|reasoning|conflict)$/)
        assert.equal(row[i] === 'board-fail', row[i - 1] === 'failed')
      } else assert.match(row[i], /^\d+$/)
    }
  }
})
