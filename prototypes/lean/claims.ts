import { z } from 'zod'

const integer = z.number().int().min(-1000).max(1000)
const halfInteger = (x: number) => Number.isSafeInteger(2 * x)
type Expr = 'x' | 'y' | number | ['+' | '-' | '*', Expr, Expr]
const operand = z.union([integer, z.enum(['x', 'y'])])
function expression(depth: number): z.ZodType<Expr> {
  if (!depth) return operand
  const arg = expression(depth - 1)
  return z.union([operand, z.tuple([z.enum(['+', '-', '*']), arg, arg])])
}
const expr = expression(5)
const polynomial = z.object({
  kind: z.literal('polynomial'), domain: z.literal('real'),
  left: expr, op: z.enum(['=', '>', '>=']), right: expr,
}).strict()
const solutions = z.object({
  kind: z.literal('solutions'), domain: z.literal('real'),
  equation: z.union([
    z.tuple([z.literal('quadratic'), integer.refine(a => a !== 0), integer, integer]),
    z.tuple([z.literal('sqrt'), integer, integer]),
  ]),
  roots: z.array(z.number().min(-10000).max(10000).refine(halfInteger)).max(2),
}).strict()
const point = z.string().regex(/^[A-Z]$/)
const relation = z.union([
  z.tuple([z.literal('distinct'), point, point]),
  z.tuple([z.enum(['midpoint', 'collinear', 'onDiameter', 'rightAngle']), point, point, point]),
  z.tuple([z.literal('equalLength'), point, point, point, point]),
])
const geometry = z.object({
  kind: z.literal('geometry'), points: z.record(point, z.tuple([integer, integer])),
  given: z.array(relation).max(8), goal: relation,
}).strict()
const claimSchema = z.discriminatedUnion('kind', [polynomial, solutions, geometry])
export type Result = { status: 'unknown' | 'skipped', reason: string }
export type Proof = { target: 'proved' | 'refuted', statement: string, proof: string, witness?: Record<string, number> }
export const unknown = (reason: string): Result => ({ status: 'unknown', reason })

// Only integers and exact half-integers enter Lean.
function numeral(n: number) {
  return Number.isInteger(n) ? (n < 0 ? '(' + n + ')' : String(n)) : '(' + (2 * n) + ' / 2)'
}

function render(x: Expr): string {
  if (typeof x === 'number') return numeral(x)
  return typeof x === 'string' ? x : '(' + render(x[1]) + ' ' + x[0] + ' ' + render(x[2]) + ')'
}

function evaluate(t: Expr, x: number, y: number): number {
  if (typeof t === 'number') return t
  if (typeof t === 'string') return t === 'x' ? x : y
  const a = evaluate(t[1], x, y), b = evaluate(t[2], x, y)
  return t[0] === '+' ? a + b : t[0] === '-' ? a - b : a * b
}

// A numerical candidate only selects a strategy. Lean must prove the negation.
function refute(statement: string, witness: Record<string, number>): Proof {
  const values = Object.values(witness).map(numeral).join(' ')
  return { target: 'refuted', statement: '¬ (' + statement + ')', witness,
    proof: 'intro h\nhave bad := h ' + values + '\nnorm_num at bad' }
}

function polynomialProof(c: z.infer<typeof polynomial>): Proof {
  const body = '(' + render(c.left) + ' : ℝ) ' + (c.op === '>=' ? '≥' : c.op) + ' ' + render(c.right)
  const vars = ['x', 'y'].map(v => body.includes(v) ? v : '_' + v)
  const statement = '∀ ' + vars.join(' ') + ' : ℝ, ' + body
  const diff = (x: number, y: number) => evaluate(c.left, x, y) - evaluate(c.right, x, y)
  const samples = [0, 1, -1, 2, -2]
  const squares = ['x', 'y', '(x-y)', '(x+y)']
  if (c.op !== '=') for (const axis of ['x', 'y']) {
    // Finite differences give 2a and b for ax²+bx+c. Higher degrees only get a hint.
    const f = (n: number) => axis === 'x' ? diff(n, 0) : diff(0, n)
    const a2 = f(1) + f(-1) - 2 * f(0)
    const b = (f(1) - f(-1)) / 2
    if (!b || ![a2, b, f(0)].every(Number.isSafeInteger)) continue
    if (a2) squares.push('(' + numeral(a2) + ' * ' + axis + ' + ' + numeral(b) + ')')
    const near = Math.round(2 * (a2 ? -b / a2 : -f(0) / b)) / 2
    if (Math.abs(near) < 10000) samples.push(near - 1, near, near + 1)
  }
  for (const x of samples) for (const y of samples) {
    const d = diff(x, y)
    if (c.op === '=' ? d !== 0 : c.op === '>' ? d <= 0 : d < 0) return refute(statement, { x, y })
  }
  return { target: 'proved', statement, proof: 'intro x y\n' +
    (c.op === '=' ? 'ring' : 'nlinarith [' + squares.map(s => 'sq_nonneg ' + s).join(', ') + ']') }
}

function solutionProof({ equation, roots }: z.infer<typeof solutions>): Proof | Result {
  const radical = equation[0] === 'sqrt'
  const [a, b, c] = radical ? [1, -equation[1], -equation[2]] : [equation[1], equation[2], equation[3]]
  const radicand = '(' + numeral(-b) + ' * x + ' + numeral(-c) + ')'
  const predicate = radical ? '0 ≤ ' + radicand + ' ∧ Real.sqrt ' + radicand + ' = x'
    : numeral(a) + ' * x^2 + ' + numeral(b) + ' * x + ' + numeral(c) + ' = 0'
  const conclusion = roots.map(r => 'x = ' + numeral(r)).join(' ∨ ') || 'False'
  const statement = '∀ x : ℝ, (' + predicate + ') ↔ (' + conclusion + ')'
  const delta = b*b - 4*a*c
  const candidates = [-1, 1].map(s => (-b + s * Math.sqrt(delta)) / (2*a))
  for (const x of [...roots, ...candidates.filter(halfInteger)]) {
    const valid = a*x*x + b*x + c === 0 && (!radical || x >= 0)
    if (valid !== roots.includes(x)) return refute(statement, { x })
  }
  if (delta < 0 && !roots.length) {
    const square = 'sq_nonneg (2 * ' + numeral(a) + ' * x + ' + numeral(b) + ')'
    return { target: 'proved', statement, proof: 'intro x\napply iff_false_intro\nintro h\n' +
      (radical ? 'obtain ⟨hd, he⟩ := h\nhave hs := Real.sq_sqrt hd\nrw [he] at hs\n' : '') +
      'nlinarith [' + square + ']' }
  }
  if (!candidates.every(halfInteger)) return unknown('unsupported-roots')
  const [u, v] = candidates.map(numeral)
  const forward = radical
    ? 'rintro ⟨hd, he⟩\n  have hn := Real.sqrt_nonneg ' + radicand + '\n  have hs := Real.sq_sqrt hd\n  rw [he] at hn hs'
    : 'intro hs'
  const split = roots.length === 2 ? 'first | left; linarith | right; linarith' : 'linarith'
  const backward = roots.length === 0 ? 'intro h; contradiction'
    : roots.length === 2 ? 'rintro (rfl | rfl) <;> norm_num' : 'rintro rfl; norm_num'
  return { target: 'proved', statement, proof: [
    'intro x', 'constructor', '· ' + forward,
    '  have factored : (x - ' + u + ') * (x - ' + v + ') = 0 := by linarith',
    '  rcases mul_eq_zero.mp factored with hu | hv <;> (' + split + ')',
    '· ' + backward,
  ].join('\n') }
}

type Relation = z.infer<typeof relation>
type Plane = z.infer<typeof geometry>
type Coordinates = Record<string, number>

// Each coordinate is a universally quantified real. The integer snapshot is a separate witness.
function conditions([kind, a, b, c, d]: Relation, points: Plane['points']) {
  const diff = (p: string, q: string) => [p + 'x - ' + q + 'x', p + 'y - ' + q + 'y']
  const norm = ([u, v]: string[]) => '((' + u + ')^2 + (' + v + ')^2)'
  const sq = (p: string, q: string) => norm(diff(p, q))
  const dist = (p: string, q: string) =>
    (points[p][0] - points[q][0]) ** 2 + (points[p][1] - points[q][1]) ** 2
  const distinct = (p: string, q: string) => ({ formula: sq(p, q) + ' > 0', holds: dist(p, q) > 0 })
  if (kind === 'distinct') return [distinct(a, b)]
  if (kind === 'equalLength') return [{ formula: sq(a, b) + ' = ' + sq(c, d), holds: dist(a, b) === dist(c, d) }]
  if (kind === 'midpoint') return ['x', 'y'].map((axis, i) => ({
    formula: a + axis + ' = (' + b + axis + ' + ' + c + axis + ') / 2',
    holds: 2 * points[a][i] === points[b][i] + points[c][i],
  }))
  if (kind === 'onDiameter') {
    const offset = ['x', 'y'].map(t => '2 * ' + a + t + ' - ' + b + t + ' - ' + c + t)
    const [u, v] = points[a].map((x, i) => 2 * x - points[b][i] - points[c][i])
    return [distinct(b, c), { formula: norm(offset) + ' = ' + sq(b, c), holds: u*u + v*v === dist(b, c) }]
  }
  const [ux, uy] = diff(a, b), [vx, vy] = diff(c, b)
  const [i, j] = points[a].map((x, k) => x - points[b][k])
  const [m, n] = points[c].map((x, k) => x - points[b][k])
  if (kind === 'collinear') return [{
    formula: '(' + ux + ') * (' + vy + ') = (' + uy + ') * (' + vx + ')', holds: i*n === j*m,
  }]
  return [distinct(a, b), distinct(c, b), {
    formula: '(' + ux + ') * (' + vx + ') + (' + uy + ') * (' + vy + ') = 0', holds: i*m + j*n === 0,
  }]
}

function geometryProof({ points, given, goal }: Plane): Proof | Result {
  const names = Object.keys(points)
  if (names.length > 6 || [...given, goal].some(r => r.slice(1).some(p => !names.includes(p)))) {
    return unknown('invalid-points')
  }
  const facts = given.flatMap(r => conditions(r, points))
  if (!facts.every(f => f.holds)) return unknown('snapshot-conflict')
  const goals = conditions(goal, points)
  if (goal[0] === 'rightAngle' && (!goals[0].holds || !goals[1].holds)) return unknown('degenerate-angle')
  const snapshot: Coordinates = {}
  for (const p of names) [snapshot[p + 'x'], snapshot[p + 'y']] = points[p]
  const vars = Object.keys(snapshot).join(' ')
  const premises = facts.map(f => f.formula)
  const statement = '∀ ' + vars + ' : ℝ, ' + [...premises, goals.map(g => g.formula).join(' ∧ ')].join(' → ')
  if (goals.some(g => !g.holds)) return refute(statement, snapshot)
  const intro = 'intro ' + vars + premises.map((_, i) => ' h' + i).join('')
  const subst = given.some(r => r[0] === 'midpoint') ? ['subst_vars'] : []
  const proof = [intro, ...subst, ...goals.slice(1).map(() => 'refine ⟨by linarith, ?_⟩'), 'linarith'].join('\n')
  if (!premises.length) return { target: 'proved', statement, proof }
  const instance = premises.join(' ∧ ').replace(/[A-Z][xy]/g, key => '(' + numeral(snapshot[key]) + ' : ℝ)')
  return { target: 'proved', statement: '(' + instance + ') ∧ (' + statement + ')',
    proof: 'refine ⟨by norm_num, ?_⟩\n' + proof }
}

export function prepare(prompt: string, claim?: unknown): Proof | Result {
  if (claim === undefined) {
    // shortcut: only route familiar Chinese commands until a structured intent is available.
    const ordinary = /^\s*(请)?(计算|求|画|绘制|展开|化简|因式分解|将|取|解方程|测量)|测量当前/.test(prompt)
    const general = /证明|认证|推导|为什么|恒成立|恒有|一定|始终|总是|等价|任意|所有|全部.*解|解集|只有.*解|增根|漏解|唯一解/.test(prompt)
    return ordinary && !general ? { status: 'skipped', reason: 'ordinary-task' } : unknown('missing-claim')
  }
  const parsed = claimSchema.safeParse(claim)
  if (!parsed.success) return unknown('unsupported-claim')
  const c = parsed.data
  switch (c.kind) {
    case 'polynomial': return polynomialProof(c)
    case 'solutions': return solutionProof(c)
    case 'geometry': return geometryProof(c)
  }
}
