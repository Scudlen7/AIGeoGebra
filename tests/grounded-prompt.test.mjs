import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadTs } from './load-ts.mjs'

const { systemPrompt } = await loadTs('src/prompt.ts')

test('board context keeps formulas distinct from rounded or missing values', () => {
  const prompt = systemPrompt('geometry', [
    { name: 'd', type: 'numeric', command: 'sqrt(2)', value: '1.41' },
    { name: 'h', type: 'numeric', command: 'Distance(A,B)', value: null },
  ])
  assert.match(prompt, /sqrt\(2\) = 1\.41/)
  assert.match(prompt, /command = value.*舍入/)
  assert.match(prompt, /Distance\(A,B\) = \?/)
})

test('all modes require named results, precision checks and bounded recovery', () => {
  for (const mode of ['geometry', 'graphing', '3d', 'cas', 'scientific', 'probability']) {
    const text = systemPrompt(mode, [])
    assert.match(text, /指定.*名称/, mode)
    assert.match(text, /value.*≈/, mode)
    assert.match(text, /failed.*skipped/, mode)
    assert.match(text, /intercepted.*停止/, mode)
  }
})

test('graphing never demonstrates blocked geometry calls', () => {
  const prompt = systemPrompt('graphing', [])
  assert.doesNotMatch(prompt, /\b(Distance|Segment|Polygon|Angle|Area|Circle|Line|Ray|Midpoint|Tangent)\(/)
  assert.match(prompt, /P=\(a,f\(a\)\).*f'\(a\)/)
})

test('3D descent paths distinguish computed iterations from the minimum', () => {
  const prompt = systemPrompt('3d', [])
  assert.match(prompt, /梯度下降.*学习率.*梯度/)
  assert.match(prompt, /Polyline.*极小点/)
  assert.match(prompt, /本例.*水平投影.*直线.*原点/)
})
