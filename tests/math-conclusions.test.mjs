import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
import test from 'node:test'
import { hardMathCases } from './eval/hard-math-cases.mjs'
import { holdout as v1 } from './eval/holdout.mjs'
import { holdout as v2 } from './eval/holdout-v2.mjs'
import { holdout as v3 } from './eval/holdout-v3.mjs'
import { loadTs } from './load-ts.mjs'
import { mathCases } from './math-cases.mjs'

test('the third paper has distinct prompts, six balanced modes and executable checks', async () => {
  const { commandProblem } = await loadTs('src/policy.ts')
  const previous = [...mathCases, ...hardMathCases, ...v1, ...v2]
  const prompts = new Set(previous.map(item => item.prompt.replace(/\s/g, '')))
  const ids = new Set(previous.map(item => item.id))
  assert.deepEqual(v3.map(item => item.mode), v2.map(item => item.mode))
  for (const item of v3) {
    const prompt = item.prompt.replace(/\s/g, '')
    assert.ok(prompt && !prompts.has(prompt) && !ids.has(item.id), item.id)
    prompts.add(prompt)
    ids.add(item.id)
    assert.ok(item.commands.length && item.commands.length <= 24)
    assert.ok(item.points || item.values || item.functions || item.exact, item.id)
    const known = new Set()
    for (const command of item.commands) {
      const issue = commandProblem(item.mode, command, { known, angleUnit: item.angleUnit || 'degree', enforceAngle: true })
      assert.equal(issue, null, item.id + ' ' + command + ' ' + issue)
      known.add(command.split(/[=:(]/)[0])
    }
  }
  const serialized = JSON.stringify(v3, (_, v) => v instanceof RegExp ? v.source : v)
  assert.equal(createHash('sha256').update(serialized).digest('hex'), '1c88a4903fe7d3b7dd044938d3027b5ce4919d699173e19a0ed6d9ce415eea93')
})

test('unknown papers and ambiguous live comparisons fail before a model request', () => {
  for (const [args, reason] of [
    [['--suite', 'v9'], /Unknown suite/],
    [['--suite', 'v3', '--live'], /--baseline/],
    [['--suite', 'v2', '--live', '--regression', '--baseline', '.'], /previously recorded/],
    [['--suite', 'v2', '--baseline', '.'], /same code/],
  ]) {
    const run = spawnSync(process.execPath, [resolve('tests/eval/compare.mjs'), ...args], {
      cwd: args.includes('--live') ? 'tests' : '.', encoding: 'utf8', timeout: 30000,
    })
    assert.equal(run.status, 1)
    assert.match(run.stderr, reason)
  }
})
