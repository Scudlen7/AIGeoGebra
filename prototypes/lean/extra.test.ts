import assert from 'node:assert/strict'
import { test } from 'node:test'
import { verify } from './verify.ts'

const sol = (equation: unknown, roots: number[]) => ({ kind: 'solutions', domain: 'real', equation, roots })
const poly = (left: unknown, op: string, right: number) => ({ kind: 'polynomial', domain: 'real', left, op, right })
const geo = (points: Record<string, number[]>, given: string[][], goal: string[]) =>
  ({ kind: 'geometry', points, given, goal })

// Development probes, kept separate from the 36 frozen examples.
const examples = [
  ['negative leading coefficient', 'proved', sol(['quadratic', -2, 2, -2], [])],
  ['two negative roots', 'proved', sol(['quadratic', 1, 13, 40], [-5, -8])],
  ['irrational roots', 'unknown', sol(['quadratic', 1, 0, -2], [])],
  ['missing double root', 'refuted', sol(['quadratic', 4, -4, 1], [])],
  ['half and integer', 'proved', sol(['quadratic', 2, 3, -2], [-2, 0.5])],
  ['negative discriminant radical', 'proved', sol(['sqrt', 1, -2], [])],
  ['two extraneous roots', 'proved', sol(['sqrt', -3, -2], [])],
  ['two radical solutions', 'proved', sol(['sqrt', 6, -8], [2, 4])],
  ['negative radicand', 'refuted', sol(['sqrt', 0, -4], [0])],
  ['real subtraction', 'refuted', poly(['-', 1, 2], '=', 0)],
  ['shifted square', 'proved', poly(['+', ['-', ['*', 'x', 'x'], ['*', 6, 'x']], 9], '>=', 0)],
  ['outside the small grid', 'refuted', poly(['-', 6, 'x'], '>', 0)],
  ['vertical diameter', 'proved', geo({ K: [2,-3], Z: [2,7], C: [-2,5] },
    [['onDiameter', 'C', 'Z', 'K'], ['distinct', 'C', 'K'], ['distinct', 'Z', 'C']], ['rightAngle', 'Z', 'C', 'K'])],
  ['equal lengths by coincidence', 'unknown', geo({ T: [-1,-3], S: [1,3], V: [0,0] },
    [], ['equalLength', 'T', 'V', 'V', 'S'])],
  ['equidistant but not collinear', 'refuted', geo({ T: [-2,4], S: [2,4], V: [0,0] },
    [['equalLength', 'T', 'V', 'V', 'S']], ['collinear', 'T', 'V', 'S'])],
] as const

for (const [name, expected, claim] of examples) {
  test(name, () => {
    const result = verify({ prompt: name, claim })
    assert.equal(result.status, expected)
    if (result.status === 'unknown') assert.ok(['unproved', 'unsupported-roots'].includes(result.reason))
  })
}
