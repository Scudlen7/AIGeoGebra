import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'
import { cases } from './cases.ts'
import { checkOutput, plan, source, verify } from './verify.ts'

test('the 36 cases are unique and their answers stay outside the verifier', () => {
  assert.equal(cases.length, 36)
  assert.equal(new Set(cases.map(([id]) => id)).size, 36)
  for (const [, prompt, expected, claim] of cases) {
    const task = plan({ prompt, claim })
    assert.equal('status' in task && task.status === 'skipped', expected === 'skipped')
    if (expected === 'skipped') assert.equal(verify({ prompt }).status, 'skipped')
    if (expected === 'proved' || expected === 'refuted') assert.ok('proof' in task)
  }
})

const square = { kind: 'polynomial', domain: 'real', left: ['*', 'x', 'x'], op: '>=', right: 0 }
test('reject raw Lean, malformed trees, unrelated fields and missing objects', () => {
  for (const claim of [
    'theorem x : False := by sorry', null, {}, { ...square, proof: 'sorry' },
    { ...square, right: 'y\naxiom p : False' }, { ...square, op: '→' },
    { ...square, left: ['+', 0, 1, 2] }, { ...square, left: Number.NaN },
    { ...square, right: 1001 }, { ...square, right: 1 / 3 },
    { kind: 'solutions', equation: ['quadratic', 0, 2, 3], roots: [], domain: 'real' },
    { kind: 'geometry', points: { A: [0,0] }, given: [], goal: ['distinct', 'A', 'B'] },
    { kind: 'geometry', points: { 'A; sorry': [0,0] }, given: [], goal: ['distinct', 'A', 'B'] },
  ]) assert.equal(verify({ prompt: '证明', claim }).status, 'unknown')
  assert.equal(verify({ prompt: '证明 x²≥0' }).status, 'unknown')
  const task = plan({ prompt: '#eval 42', claim: square })
  assert.ok('proof' in task)
  assert.doesNotMatch(source([task]), /#eval|sorry/)
})

test('roots must be exact half-integers even in scientific notation', () => {
  const claim = { kind: 'solutions', equation: ['quadratic', 1, -2, 1], roots: [1e-7], domain: 'real' }
  assert.deepEqual(plan({ prompt: '求解', claim }), { status: 'unknown', reason: 'unsupported-claim' })
})

test('a snapshot cannot add a missing hypothesis to the theorem', () => {
  const [, , , claim] = cases.find(([id]) => id === 'G10')!
  const task = plan({ prompt: '证明', claim })
  assert.ok('proof' in task)
  const universal = task.statement.split('∀')[1]
  assert.match(universal, /Px Py : ℝ/)
  assert.doesNotMatch(universal, /\b[345]\b/)
  assert.equal(universal.split('→').length, 3)
})

test('missing, partial, unexpected and sorry-based certificates never pass', () => {
  const message = (data: string) => JSON.stringify({ severity: 'information', data })
  const ok = message("'checked0' depends on axioms: [propext, Classical.choice, Quot.sound]")
  assert.equal(checkOutput(ok, 1), undefined)
  assert.equal(checkOutput(ok, 2), 'missing-certificate')
  assert.equal(checkOutput('', 1), 'missing-certificate')
  for (const axiom of ['sorryAx', 'fake', 'native.ax_1']) {
    assert.equal(checkOutput(message("'checked0' depends on axioms: [" + axiom + "]"), 1), 'untrusted-axiom')
  }
  assert.equal(checkOutput(ok + '\n{"severity":"error"}', 1), 'lean-error')
})

test('the JSON CLI accepts UTF-8 BOM and fails closed on malformed input', () => {
  for (const [input, expected] of [['\uFEFF{"prompt":"计算 2+3"}', 'skipped'], ['{', 'unknown']]) {
    const result = spawnSync(process.execPath, ['verify.ts'], { cwd: import.meta.dirname, input, encoding: 'utf8' })
    assert.equal(result.status, 0)
    assert.equal(JSON.parse(result.stdout).status, expected)
  }
})

test('subtraction of constants uses the real domain, never truncated Nat subtraction', () => {
  const task = plan({ prompt: '1−2=0?', claim: { ...square, left: ['-', 1, 2], op: '=' } })
  assert.ok('proof' in task)
  assert.match(task.statement, /\(1 - 2\).*: ℝ/)
})

test('a missing claim cannot turn a theorem into an ordinary calculation', () => {
  const prompts = cases.filter(([, , expected]) => expected !== 'skipped').map(([, prompt]) => prompt)
  for (const prompt of [...prompts, '画出图像并证明恒成立', '求出全部实数解', '计算后如何排除增根？', '只有这些解吗？']) {
    assert.deepEqual(verify({ prompt }), { status: 'unknown', reason: 'missing-claim' }, prompt)
  }
})
