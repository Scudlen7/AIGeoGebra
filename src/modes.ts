import type { BoardOptions } from './board'
import type { CalculatorMode } from './types'

export type ModeTemplate = {
  label: string
  prompt: string
}

export type ModeDefinition = {
  id: CalculatorMode
  label: string
  fullLabel: string
  accent: string
  icon: string
  ready: boolean
  eyebrow: string
  title: string
  lede: string
  shortDesc: string
  placeholder: string
  empty: string
  examples: string[]
  templates: ModeTemplate[]
  applet?: BoardOptions
  submitLabel: string
  logLabel: string
}

export const modeList: ModeDefinition[] = [
  {
    id: 'geometry',
    label: '几何',
    fullLabel: '平面几何',
    accent: '#0b6e75',
    icon: 'triangle',
    ready: true,
    eyebrow: '平面几何',
    title: 'AI GeoGebra',
    lede: '说一句话，生成 GeoGebra 命令，并在几何画板上执行。失败的命令会停下来，并自动再改一次。Ctrl+Enter 提交 · Esc 停止 · 每个模式分开保存。',
    shortDesc: '构造点、线、圆与多边形，验证几何定理与辅助线关系。',
    placeholder: '例如：画一个等腰三角形，并标出底边上的中线',
    empty: '从示例开始，或直接描述要画的图形。',
    examples: [
      '画三角形 ABC，A(0,0)、B(4,0)、C(1,3)，并作出 AB 边上的高',
      '画一个圆和圆外一点，过该点作圆的两条切线',
      '画出函数 f(x)=x^2-2 与直线 y=x，并标出交点',
      '画一个平行四边形，并作出它的两条对角线',
    ],
    templates: [
      { label: '几何 · 三角形外接圆', prompt: '已知三角形 ABC，A(0,0)、B(5,0)、C(1,4)，求外接圆、外心及半径。' },
      { label: '几何 · 圆与双切线', prompt: '画以 O(0,0) 为圆心、半径为 2 的圆，在圆外取点 P(5,1)，过 P 作圆的两条切线并标出切点。' },
      { label: '几何 · 重心与中线', prompt: '作边长为 4 的正三角形 ABC，作出三条中线并标出重心 G，测量 AG 的长度。' },
      { label: '通用 · 条件与目标', prompt: '已知条件：\n求解目标：\n请逐步解释并验证结果。' },
    ],
    applet: {
      appName: 'geometry',
      showToolBar: true,
      showAlgebraInput: true,
    },
    submitLabel: '作图',
    logLabel: '命令',
  },
  {
    id: '3d',
    label: '3D',
    fullLabel: '空间几何',
    accent: '#3e5ec4',
    icon: 'cube',
    ready: true,
    eyebrow: '空间几何',
    title: '3D 计算器',
    lede: '说一句话，生成空间作图命令，并在 3D 计算器里执行。可以旋转查看。失败的命令会停下来，并自动再改一次。',
    shortDesc: '构建棱锥、球体、空间线面与二元曲面，自由旋转观察。',
    placeholder: '例如：画一个棱锥，底面在水平面上，顶点在上方',
    empty: '从示例开始，或直接描述要画的空间图形。',
    examples: [
      '画棱锥 ABCD，底面 A(0,0,0)、B(3,0,0)、C(1,2,0)，顶点 D(1,1,3)',
      '画球心 O(0,0,0)、半径为 2 的球',
      '画平面 ABC，A(0,0,0)、B(2,0,0)、C(0,2,1)，以及直线 PQ，P(0,0,2)、Q(2,2,0)，并标出交点',
      '画出曲面 f(x, y) = x^2 + y^2',
    ],
    templates: [
      { label: '3D · 三棱锥与高', prompt: '画棱锥 ABCD，底面 A(0,0,0)、B(3,0,0)、C(1,2,0)，顶点 D(1,1,3)，并标出棱长。' },
      { label: '3D · 线面交点', prompt: '画平面 ABC（A(0,0,0)、B(3,0,0)、C(0,3,1)）和直线 PQ（P(0,0,3)、Q(3,3,0)），标出交点。' },
      { label: '3D · 抛物面', prompt: '画出二元曲面 f(x, y) = x^2 + y^2 并解释它的开口方向与对称性。' },
      { label: '通用 · 条件与目标', prompt: '已知条件：\n求解目标：\n请逐步解释并验证结果。' },
    ],
    applet: {
      appName: '3d',
      showToolBar: true,
      showAlgebraInput: true,
    },
    submitLabel: '作图',
    logLabel: '命令',
  },
  {
    id: 'probability',
    label: '概率',
    fullLabel: '概率分布',
    accent: '#7e49b3',
    icon: 'chart-bell',
    ready: true,
    eyebrow: '概率分布',
    title: '概率计算器',
    lede: '说一句话，计算概率分布。失败的命令会停下来，并自动再改一次。',
    shortDesc: '覆盖 15 类连续与离散分布，联动区间阴影与分位数查询。',
    placeholder: '例如：标准正态分布，求小于 1.96 的概率',
    empty: '从示例开始，或直接描述分布和要计算的概率。',
    examples: [
      '标准正态分布，求小于 1.96 的概率',
      '二项分布：10 次独立试验，每次成功概率 0.5，求恰好成功 6 次的概率',
      '泊松分布，平均次数为 3，求次数不超过 2 的概率',
      '画出自由度为 5 的卡方分布密度曲线',
    ],
    templates: [
      { label: '概率 · 正态区间概率', prompt: '标准正态分布 Z ~ N(0,1)，求 P(-1.96 ≤ Z ≤ 1.96) 并解释意义。' },
      { label: '概率 · 二项分布', prompt: '二项分布 B(10, 0.5)，求恰好成功 6 次以及至少成功 7 次的概率。' },
      { label: '概率 · 分位数反求', prompt: '标准正态分布中，左尾概率为 0.95 对应的分位数是多少？' },
      { label: '通用 · 条件与目标', prompt: '已知条件：\n求解目标：\n请逐步解释并验证结果。' },
    ],
    applet: {
      appName: 'classic',
      perspective: 'B',
      showToolBar: false,
      showAlgebraInput: false,
    },
    submitLabel: '计算',
    logLabel: '命令',
  },
  {
    id: 'scientific',
    label: '计算器',
    fullLabel: '科学计算',
    accent: '#b45c1e',
    icon: 'calculator',
    ready: true,
    eyebrow: '科学计算',
    title: '科学计算器',
    lede: '说一句话，生成算式并求出结果。右上角可以切换角度和弧度。失败的算式会停下来，并自动再改一次。',
    shortDesc: '三角函数、对数、根式、阶乘与科学计数法，支持角度/弧度制。',
    placeholder: '例如：计算 30 度的正弦，再加上 log(100)',
    empty: '从示例开始，或直接说出要计算的内容。',
    examples: [
      '计算 30 度的正弦，再加上 log(100)',
      '计算 5 的阶乘与根号 2 的和',
      '计算 2.5 乘以 10 的 3 次方，再乘以 3.2 乘以 10 的 -1 次方',
      '计算 e 的平方，再向下取整',
    ],
    templates: [
      { label: '计算 · 三角与对数', prompt: '计算 sin(30°) + cos(60°) + log(100) 的值，写出巧算步骤。' },
      { label: '计算 · 科学计数法', prompt: '计算 (2.5 × 10^3) × (3.2 × 10^-1) 的结果。' },
      { label: '计算 · 阶乘与根式', prompt: '计算 5! + sqrt(2) 的精确表达式与近似值。' },
      { label: '通用 · 条件与目标', prompt: '已知条件：\n求解目标：\n请逐步解释并验证结果。' },
    ],
    applet: {
      appName: 'scientific',
      showToolBar: false,
      showAlgebraInput: true,
    },
    submitLabel: '计算',
    logLabel: '算式',
  },
  {
    id: 'graphing',
    label: '绘图',
    fullLabel: '函数绘图',
    accent: '#126ca8',
    icon: 'chart-line',
    ready: true,
    eyebrow: '函数绘图',
    title: '绘图计算器',
    lede: '绘制函数和方程的图像，比较曲线或标出交点。',
    shortDesc: '绘制函数、方程与不等式图像，用动态滑块探索曲线交点。',
    placeholder: '例如：画出 y=x² 和 y=4，并标出交点',
    empty: '描述要画的函数或方程，也可以直接在画板里输入。',
    examples: ['画出 y=x² 和 y=4，并标出交点', '比较 y=sin(x) 和 y=cos(x) 的图像', '用滑块 a 探索 y=a(x-1)² 的开口', '画出 y=2^x 和 y=ln(x)+2 并判断是否相交'],
    templates: [
      { label: '函数 · 曲线交点', prompt: '画出 y=x² 与 y=2x+3，求交点并解释解法。' },
      { label: '函数 · 参数滑块', prompt: '创建滑块 a、b，画出二次函数 f(x) = a(x-b)² 并说明参数变化规律。' },
      { label: '函数 · 指数与对数', prompt: '在同一坐标系画出 y=2^x 与 y=ln(x)+2，判断它们是否相交。' },
      { label: '通用 · 条件与目标', prompt: '已知条件：\n求解目标：\n请逐步解释并验证结果。' },
    ],
    applet: { appName: 'graphing', showToolBar: true, showAlgebraInput: true },
    submitLabel: '作图',
    logLabel: '命令',
  },
  {
    id: 'cas',
    label: 'CAS',
    fullLabel: '符号计算（CAS）',
    accent: '#1d7660',
    icon: 'function',
    ready: true,
    eyebrow: '符号计算',
    title: '符号计算（CAS）',
    lede: '精确求解方程，做因式分解、化简、求导和积分。',
    shortDesc: '方程精确求解、因式分解、化简、符号求导、定积分与极限。',
    placeholder: '例如：求 x²-5x+6=0 的精确解',
    empty: '描述符号计算问题，也可以直接在计算器里输入算式。',
    examples: ['求 x²-5x+6=0 的精确解', '分解 x²-9', '对 x³+2x 求导', '求 ∫₀¹ 2x dx'],
    templates: [
      { label: 'CAS · 解方程与因式分解', prompt: '精确求解 x² - 5x + 6 = 0，并给出对应的因式分解过程。' },
      { label: 'CAS · 求导与积分', prompt: '对 f(x) = x³ + 2x 求导，并计算定积分 ∫₀¹ 2x dx。' },
      { label: 'CAS · 化简求值', prompt: '化简分式 (x² - 9) / (x² - 3x) 并说明定义域。' },
      { label: '通用 · 条件与目标', prompt: '已知条件：\n求解目标：\n请逐步解释并验证结果。' },
    ],
    applet: { appName: 'cas', showToolBar: true, showAlgebraInput: true },
    submitLabel: '计算',
    logLabel: '算式',
  },
]

const modeIds = new Set<string>(modeList.map((item) => item.id))

export function isCalculatorMode(value: unknown): value is CalculatorMode {
  return typeof value === 'string' && modeIds.has(value)
}

export function modeDefinition(id: CalculatorMode) {
  return modeList.find((item) => item.id === id) ?? modeList[0]
}
