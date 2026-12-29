import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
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
