import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import { hardMathCases } from './eval/hard-math-cases.mjs'
import { gradeCase } from './eval/grade.mjs'
import { holdout } from './eval/holdout.mjs'
import { mathCases } from './math-cases.mjs'
import { loadTs } from './load-ts.mjs'

const ok = { results: [{ status: 'ok' }] }
const failed = { results: [{ status: 'failed' }, { status: 'skipped' }] }
const rolledBack = { results: [{ status: 'rolledBack' }] }
const fixture = { values: { d: 8 } }
const api = {
  exists: name => name === 'd',
  isDefined: () => true,
  getValue: () => 8,
}
const board = { getApi: () => api }

test('only a recovered execution failure counts as corrected', () => {
  const score = (reports, extra) => gradeCase(fixture, { reports, ...extra }, board).outcome
  assert.equal(score([ok]), 'first-pass')
  assert.equal(score([ok, ok, ok]), 'multi-step')
  assert.equal(score([failed, ok]), 'corrected')
  assert.equal(score([ok, rolledBack, ok]), 'corrected')
  assert.equal(score([ok, { ...rolledBack, undo: true }, ok]), 'multi-step')
  assert.equal(score([ok], { retries: [0] }), 'retried')
  assert.equal(score([ok, ok], { retries: [1] }), 'retried')
  for (const reports of [[], [{ results: [] }], [failed], [ok, failed], [ok, rolledBack]]) {
    assert.equal(score(reports), 'failed')
  }
  assert.equal(score([failed, ok], { error: 'timeout' }), 'failed')
  assert.equal(gradeCase({ values: { d: 7 } }, { reports: [failed, ok] }, board).outcome, 'failed')
})

test('missing zero, undefined points and empty oracles cannot pass', () => {
  const empty = { ...api, getValue: () => 0, getXcoord: () => 0, getYcoord: () => 0, isDefined: () => false }
  for (const item of [{ values: { missing: 0 } }, { points: { d: [0, 0] } }, {}]) {
    assert.equal(gradeCase(item, { reports: [ok] }, { getApi: () => empty }).outcome, 'failed')
  }
})

test('hg2 requires the right locus and a moving midpoint, independently of AB', () => {
  const hg2 = hardMathCases.find(item => item.id === 'hg2')
  assert.equal(gradeCase(hg2, { reports: [ok] }, board).outcome, 'failed')
  const points = { A: [0, 0], B: [8, 0], P: [4, 0], Q: [6, 0] }
  const fake = {
    ...api,
    exists: name => name in points || ['k', 'c'].includes(name),
    getObjectType: name => ({ c: 'circle', k: 'locus' })[name] || 'point',
    getVisible: () => true,
    getCommandString: name => ({ k: 'Locus[Q, P]', P: 'Point[c]' })[name],
    getXcoord: name => points[name][0], getYcoord: name => points[name][1],
    setCoords(name, x, y) {
      const scale = 4 / Math.hypot(x, y)
      points[name] = [x * scale, y * scale]
      points.Q = [4 + x * scale / 2, y * scale / 2]
    },
  }
  const score = override => gradeCase(hg2, { reports: [ok] }, { getApi: () => ({ ...fake, ...override }) }).outcome
  assert.equal(score({}), 'first-pass')
  assert.deepEqual(points.P, [4, 0])
  assert.equal(score({ getCommandString: name => name === 'k' ? 'Locus[A, P]' : 'Point[c]' }), 'failed')
  assert.equal(score({ setCoords() {} }), 'failed')
  assert.equal(score({ getYcoord: name => name === 'Q' ? 0 : fake.getYcoord(name) }), 'failed')
  assert.deepEqual(points.P, [4, 0])
})

test('hp2 matches the independent binomial mass sum', () => {
  let sum = 0
  let choose = 1
  for (let k = 0; k <= 8; k++) {
    if (k >= 4) sum += choose * 0.3 ** k * 0.7 ** (20 - k)
    choose *= (20 - k) / (k + 1)
  }
  assert.ok(Math.abs(hardMathCases.find(item => item.id === 'hp2').values.p - sum) < 1e-12)
})

test('holdout v1 stays fixed, disjoint from regression prompts and executable under command policy', async () => {
  const { commandProblem } = await loadTs('src/policy.ts')
  const prompts = new Set([...mathCases, ...hardMathCases].map(item => item.prompt))
  assert.equal(new Set(holdout.map(item => item.id)).size, 100)
  assert.equal(new Set(holdout.map(item => item.mode)).size, 6)
  for (const item of holdout) {
    assert.ok(!prompts.has(item.prompt), item.id)
    prompts.add(item.prompt)
    assert.ok(item.points || item.values || item.exact, item.id)
    const known = new Set()
    for (const command of item.commands) {
      assert.equal(commandProblem(item.mode, command, { known, angleUnit: item.angleUnit || 'degree', enforceAngle: true }), null, item.id)
      known.add(command.split(/[=:(]/)[0])
    }
  }
  const serialized = JSON.stringify(holdout, (_, v) => v instanceof RegExp ? v.source : v)
  assert.equal(createHash('sha256').update(serialized).digest('hex'), '06a24956bafb01e6a14a7f5495aeed61c75b2b6505315c4b8ae6dc7bcc419d48')
})

test('CAS requires the named result on the final board and the same value after restore', () => {
  const item = { exactName: 'ans', exact: /^2$/ }
  const score = (name, restored) => {
    let value = '2'
    return gradeCase(item, { reports: [ok] }, {
      ...board,
      listObjects: () => [{ name, value }],
      captureBoard: () => '<geogebra/>',
      resetBoard() {},
      restoreBoard() { value = restored },
    }).outcome
  }
  assert.equal(score('other', '2'), 'failed')
  assert.equal(score('ans', '12'), 'failed')
  assert.equal(score('ans', '2'), 'first-pass')
})
