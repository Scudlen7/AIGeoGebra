// Hand-labeled fixtures. The runner passes only prompt and claim to the verifier.
const square = (x: unknown) => ['*', x, x]
const polynomial = (left: unknown, op: string, right: unknown) =>
  ({ kind: 'polynomial', domain: 'real', left, op, right })
const solutions = (equation: unknown, roots: number[]) =>
  ({ kind: 'solutions', domain: 'real', equation, roots })
const geometry = (points: Record<string, number[]>, given: string[][], goal: string[]) =>
  ({ kind: 'geometry', points, given, goal })

const mid = ['midpoint', 'M', 'A', 'B']
const equal = ['equalLength', 'A', 'M', 'M', 'B']
const circle = ['onDiameter', 'P', 'A', 'B']
const angle = ['rightAngle', 'A', 'P', 'B']
const nondegenerate = [['distinct', 'P', 'A'], ['distinct', 'P', 'B']]
const diameter = { A: [-5, 0], B: [5, 0], P: [3, 4] }
const segment = { A: [-2, 1], B: [4, 5], M: [1, 3] }
const bisector = ['equalLength', 'P', 'A', 'P', 'B']

export const algebra = [
  ['A01', '证明平方差公式。', 'proved',
    polynomial(['*', ['+', 'x', 'y'], ['-', 'x', 'y']], '=', ['-', square('x'), square('y')])],
  ['A02', '任意实数 x 都有 x²+1>0 吗？', 'proved', polynomial(['+', square('x'), 1], '>', 0)],
  ['A03', '证明任意实数 x、y 满足 x²+y²≥2xy。', 'proved',
    polynomial(['+', square('x'), square('y')], '>=', ['*', 2, ['*', 'x', 'y']])],
  ['A04', 'x²−5x+6=0 的全部实数解是 2 和 3 吗？', 'proved', solutions(['quadratic', 1, -5, 6], [2, 3])],
  ['A05', '√(2x+3)=x 仅有实根 3 吗？', 'proved', solutions(['sqrt', 2, 3], [3])],
  ['A06', '4x²+4x+1=0 有且仅有一个实根 −1/2 吗？', 'proved',
    solutions(['quadratic', 4, 4, 1], [-0.5])],
  ['A07', '是否恒有 (x+y)²=x²+y²？', 'refuted',
    polynomial(square(['+', 'x', 'y']), '=', ['+', square('x'), square('y')])],
  ['A08', '是否对所有实数都有 x²>0？', 'refuted', polynomial(square('x'), '>', 0)],
  ['A09', 'x²−5x+6=0 是否仅有实根 2？', 'refuted', solutions(['quadratic', 1, -5, 6], [2])],
  ['A10', '√(2x+3)=x 的实数解集是 {−1,3} 吗？', 'refuted', solutions(['sqrt', 2, 3], [-1, 3])],
  ['A11', '没有给出 x 的限制，能否直接约掉 x？', 'unknown', polynomial(['/', square('x'), 'x'], '=', 'x')],
  ['A12', '复数范围内 x²+1=0 无解吗？', 'unknown',
    { ...solutions(['quadratic', 1, 0, 1], []), domain: 'complex' }],
] as const

export const plane = [
  ['G01', 'M 为 AB 中点，证明 AM=MB。', 'proved', geometry(segment, [mid], equal)],
  ['G02', 'M 为 AB 中点，证明 A、M、B 共线。', 'proved', geometry(segment, [mid], ['collinear', 'A', 'M', 'B'])],
  ['G03', '以 AB 为直径，P 在圆上且异于端点，证明 APB 是直角。', 'proved',
    geometry(diameter, [circle, ...nondegenerate], angle)],
  ['G04', 'P 在以 AB 为直径的圆上，M 是 AB 中点，证明 PM=AM。', 'proved',
    geometry({ ...diameter, M: [0, 0] }, [circle, mid], ['equalLength', 'P', 'M', 'A', 'M'])],
  ['G05', 'MA=MB 且 PA=PB，M 为 AB 中点，A≠B、P≠M，证明 PM⊥AM。', 'proved',
    geometry({ A: [-2, 0], B: [2, 0], M: [0, 0], P: [0, 3] },
      [mid, equal, bisector, ['distinct', 'A', 'B'], ['distinct', 'P', 'M']], ['rightAngle', 'P', 'M', 'A'])],
  ['G06', '直角三角形 APB 中 P 为直角，斜边中点 M 到 P、B 等距。', 'proved',
    geometry({ ...diameter, M: [0, 0] }, [angle, mid, ['distinct', 'A', 'B']], ['equalLength', 'P', 'M', 'B', 'M'])],
  ['G07', '直径所对的圆周角为直角，是否总有 PA=PB？', 'refuted',
    geometry(diameter, [circle, ...nondegenerate], bisector)],
  ['G08', 'AM=MB 就能断定 M 是中点吗？', 'refuted',
    geometry({ A: [-2, 0], B: [2, 0], M: [0, 3] }, [equal], mid)],
  ['G09', 'AB 中点 M 是否总满足 AM=AB？', 'refuted',
    geometry(segment, [mid], ['equalLength', 'A', 'M', 'A', 'B'])],
  ['G10', '自由点 P 恰在圆上，能否仅凭当前读数证明拖动后始终为直角？', 'unknown',
    geometry(diameter, nondegenerate, angle)],
  ['G11', 'P 与 A 重合，能把 APB 当正常三角形计算角度吗？', 'unknown',
    geometry({ ...diameter, P: diameter.A }, [circle], angle)],
  ['G12', '画板声明 M 是中点但实例不符，能否认证 AM=MB？', 'unknown',
    geometry({ ...segment, M: [1, 4] }, [mid], equal)],
] as const

export const ordinary = [
  ['N01', '计算 sin(30°)+log₁₀(100)。'],
  ['N02', '求三角形 ABC 的面积并显示两位小数。'],
  ['N03', '画 y=x² 和 y=2x−1，标出交点。'],
  ['N04', '展开 (x+2)³。'],
  ['N05', '将 x²−5x+6 因式分解。'],
  ['N06', '计算均匀硬币抛 10 次恰好 6 次正面的概率。'],
  ['N07', '画一个棱长为 4 的正方体。'],
  ['N08', '求 sin(x) 在 x=0 处的导数。'],
  ['N09', '取线段 AB 的中点并标出坐标。'],
  ['N10', '解方程 x²−5x+6=0，给出数值结果。'],
  ['N11', '已知直径 AB，测量当前的 ∠APB。'],
  ['N12', '将画板向右平移并显示网格。'],
].map(([id, prompt]) => [id, prompt, 'skipped', undefined] as const)

export const cases = [...algebra, ...plane, ...ordinary]
