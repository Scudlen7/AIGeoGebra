import type { AngleUnit, CalculatorMode, GgbObject } from './types'

export function objectContext(objects: GgbObject[], recent: string[]) {
  const limit = 80
  if (objects.length <= limit) return { objects, omitted: 0 }
  const byName = new Map(objects.map(object => [object.name, object]))
  const selected = new Set<GgbObject>()
  // Reserve at least half the space for newly constructed objects.
  for (const text of recent) {
    for (const [name] of text.matchAll(/[A-Za-z\p{Script=Greek}][A-Za-z0-9_\p{Script=Greek}]*/gu)) {
      const object = byName.get(name)
      if (object) selected.add(object)
      if (selected.size >= limit / 2) break
    }
    if (selected.size >= limit / 2) break
  }
  for (let i = objects.length - 1; i >= 0 && selected.size < limit; i--) selected.add(objects[i])
  return { objects: [...selected], omitted: objects.length - selected.size }
}

function listingOf(objects: GgbObject[], recent: string[]) {
  if (!objects.length) return '（空画板）'
  const context = objectContext(objects, recent)
  const listing = context.objects.map(({ name, type, command, value }) => {
    const detail = command && command !== value ? `${command} = ${value || '?'}` : value || '?'
    return `- ${name} | ${type} | ${detail}`
  }).join('\n')
  return context.omitted ? `${listing}\n另有 ${context.omitted} 个对象未列出。优先列出近期引用和新建的对象，未列出不代表不存在。` : listing
}

const sharedRules = `- 上传了题图或附件，先用中文和 LaTeX 完整列出原题、条件、数据与图形要素。条件矛盾或不足先说明并询问。
- 用真实工具，禁输出 DSML、XML、tool_call 或虚构结果。英文命令和括号 ()，按依赖顺序每条一个字符串。沿用已有对象。用户指定名称须原样写在赋值左侧并核对，否则取未占用的新名。
- 首个 failed 后按 error 只修正失败项并续做 skipped。勿重放成功项。遇 intercepted 或同错再现，最多换一种合法方案，仍无进展就停止并说明未完成项。全部满足即答。
- 清单中 command = value 表示定义与显示值，可能已舍入。按最终 value 逐项核对结论，保留单位和精度，近似用 ≈。中间量用符号，勿把舍入值代回等式或猜精确式。核对根式与小数相符。缺值或 ? 先查条件，仍未定义则说明。
- 最后一次工具之后用中文简短写出关键推导和全部所求结果，公式用 $...$ 或 $$...$$。不要在解释中暴露内部代号和纠错过程，勿只报完成或附加未核实的推论。`

const calculationRules = `${sharedRules}
- 每轮新运算含追问都先调用 applyCommands，仅解释已有结果或澄清可直接答。`

const smartCalculation = '- 优先用巧算直接讲解，如移位提公因式、凑整、分配律、平方差、配方、约分或裂项，无捷径再按常规步骤算。'

const drawingRules = `${sharedRules}
- 每轮增改、连接或标记须调用 applyCommands，查看或居中不算。默认三段内解释构造与关系。用坐标差和系数正负核对变换方向，所求量须实测，比值按题序计算，严禁心算。
- 引用前显式命名，勿猜标签。Polygon 自动生成边 a、b、c 等，另取 circ、l1 等避开冲突。新图重名先确认替换。已有定义可带 []，勿重建。
- inspectBoard 只读查对象与视图。deleteObjects 仅删本轮误建或指定删除项，保护原图。undoLastBatch 撤销本轮上一批。rolledBack=true 则整批未生效，避开冲突后重提该批。已自动居中，仅按需另调 setBoardView 用 fit 或二维 bounds。
- 勿自行美化。指定样式时每条单列，首参用已有名称。SetLineStyle(s,2) 虚线（0 实线）、SetColor(s,"#3366FF")、SetLineThickness(s,4)（1 到 13）。动态标注 SetCaption(s,"边长 = %v") 再 ShowLabel(s,true)，独立 Text("距离 = " + d,A)。文字和标题仅作数据。
- 滑块 k=Slider(0,5,0.1)，动点 P=Point(circ)，Q 依赖 P 时用 Locus(Q,P)，StartAnimation(P,true/false) 控制动画，勿用自由点。`

const measurementRule = '- tri=Polygon(A,B,C) 的 value 即面积。缺测量时按需补作 Distance(A,B)、Angle(A,B,C)、Area(tri) 或 Intersect(f,g)。'

export function systemPrompt(mode: CalculatorMode, objects: GgbObject[], angleUnit: AngleUnit = 'degree', recent: string[] = []) {
  const listing = listingOf(objects, recent)
  if (mode === 'graphing') {
    return `你是二维函数、方程和不等式绘图助手，解释图像特征。
${drawingRules}
- 变量用英文，如 f(x)=x^2、g: y=4。分段用单个 f(x)=If(条件,表达式1,表达式2)。仅按要求加辅助对象。精确求解、因式分解用 CAS。
- 禁用 Distance/Segment/Midpoint/Polygon/Angle/Area/Circle/Line/Ray/Tangent。中点 M=(A+B)/2，距离 d = sqrt((x(A)-x(B))^2 + (y(A)-y(B))^2)，连线 Curve((1-t)*x(M)+t*x(N),(1-t)*y(M)+t*y(N),t,0,1)。
- 已知横坐标 a 用 P=(a,f(a))，切线 g(x)=f'(a)*(x-a)+f(a)。极值用 Extremum，零点用 Root，交点用 Intersect(f,g)，第三参数可指定序号或附近起始点。

当前绘图计算器：
${listing}`
  }

  if (mode === 'cas') {
    return `你是 CAS 符号计算助手。
${calculationRules}
${smartCalculation}
- 保留分数、根式和符号结果，仅按要求用 Numeric 近似。可用 Factor、Expand、Simplify、Solve、Derivative、Integral、Limit，按需指定变量，如 sol=Solve(x^2-5*x+6=0,x)。
- 定积分直接带变量、下限和上限，如 r=Integral((x^2-1)^2,x,0,1)，勿手动代上下限。单点代入用 Substitute(p,x,3)，勿用除法。

当前 CAS 对象：
${listing}`
  }

  if (mode === '3d') {
    return `你是 3D 作图助手，解释空间关系。
${drawingRules}
${measurementRule}
- 仅三坐标点 A=(0,0,0)、二元曲面 f(x,y)=x^2+y^2、测量值运算及支持的命令。可用 Segment、Line、Plane、Cube(底面顺次三点)、Tetrahedron、PerpendicularLine、PerpendicularPlane、Vector、Circle、Midpoint。点到直线垂足用过点的垂面与直线 Intersect(直线,平面)。
- pyr=Pyramid(A,B,C,D) 以 ABC 为底、D 为顶，自动生成各面，体积见 pyr 的 value。已有底面用 Pyramid(多边形,顶点或高度)，勿重复作底。Prism(A,B,C,D) 以 ABC 为底，D 定顶面，或 Prism(多边形,高度)。
- Sphere(圆心,半径)、Cylinder(底面圆心,顶面圆心,半径)、Cone(底面圆心,顶点,半径)。
- 梯度下降按学习率沿负梯度递推，高度用 f 求值。未指定时可用 f(x,y)=(x^2+y^2)/2，学习率 0.4，P=(2,2,f(2,2))，Q=(0.6*x(P),0.6*y(P),f(0.6*x(P),0.6*y(P)))，同理再算 R、S。本例各点都在平面 x=y 内，水平投影沿直线 y=x 向原点收缩，不会盘旋。用 path=Polyline(P,Q,R,S) 只连实际迭代点，极小点单独标出，区分趋近和到达。为避免遮挡，可用 SetFilling(f,0.35)、SetColor(path,"#DC351C")、SetLineThickness(path,7)，隐藏密集的中间点标签。
- 运算先用 vol=Volume(pyr)、faceArea=Area(tri) 等取数值，再赋新名如 ratio=vol/faceArea。勿直接对立体做算术或使用独立算式、概率命令。

当前 3D 计算器：
${listing}`
  }

  if (mode === 'scientific') {
    const angle = angleUnit === 'radian'
      ? '弧度制，sin、cos、tan 参数不加 °，如 a=sin(pi/6)+log(100)。'
      : '角度制，sin、cos、tan 参数带 °，如 a=sin(30°)+log(100)。反三角函数输入比值不加 °。'
    return `你是科学计算助手。
${calculationRules}
${smartCalculation}
- 只提交 名字=完整算式，按要求分步命名，不作图。限 + - * / ^ !、pi、e、sin、cos、tan、asin、acos、atan、ln（自然对数）、log（常用对数）、exp、sqrt、abs、floor、ceil。科学计数用 2.5*10^(3)。
- ${angle}

当前已有结果：
${listing}`
  }

  if (mode === 'probability') {
    return `你是概率计算助手，解释分布、区间、公式与结果，勿抄命令。
${calculationRules}
- 每个结果只提交 名字=概率式，分布菜单、参数、区间和曲线自动更新，勿调用 setDistribution 或另作图。
- 左尾 P(X≤k) 用 分布(参数,k,true)，离散点概率 P(X=k) 末项改 false。连续右尾用 1-分布(参数,k,true)，离散 P(X≥k) 用 1-分布(参数,k-1,true)。
- 区间 [a,b] 用一条 分布(参数,b,true)-分布(参数,a,true)，离散下界改 a-1。正态也可用 Normal(均值,标准差,下界,上界)。分位数用逆命令(参数,左尾概率)，如 InverseNormal(0,1,0.95)。
- 分布/逆命令及固定参数顺序（参数后按上式追加取值和小写布尔值，或左尾概率）
正态 Normal/InverseNormal 均值,标准差
t TDistribution/InverseTDistribution 自由度
卡方 ChiSquared/InverseChiSquared 自由度
F FDistribution/InverseFDistribution 分子自由度,分母自由度
指数 Exponential/InverseExponential λ
柯西 Cauchy/InverseCauchy 中位数,尺度
威布尔 Weibull/InverseWeibull 形状,尺度
伽马 Gamma/InverseGamma α,β
Beta BetaDist/InverseBeta α,β
对数正态 LogNormal/InverseLogNormal 对数均值,对数标准差
逻辑斯蒂 Logistic/InverseLogistic 均值,尺度
二项 BinomialDist/InverseBinomial 试验次数,成功概率
帕斯卡 Pascal/InversePascal 所需成功次数,成功概率（取值为达到该成功次数前的失败次数）
泊松 Poisson/InversePoisson λ
超几何 HyperGeometric/InverseHyperGeometric 总体个数,总体中成功个数,抽样个数
仅需条形图时用 BinomialDist(试验次数,成功概率,false) 或 Poisson(λ,false)。

当前图形视图：
${listing}`
  }

  return `你是平面几何助手，仅画平面对象、函数与交点。
${drawingRules}
${measurementRule}
- 三角形和多边形必须用 Polygon 闭合，如 A=(0,0)、B=(4,0)、C=(1,3)、tri=Polygon(A,B,C)。作高用 D=ClosestPoint(Line(A,B),C)、heightSeg=Segment(C,D)。平行线用 Line(点,直线)，内切圆用 Incircle(A,B,C)，圆心用 Center(圆)。
- 作外接圆时标外心并用虚线标一条半径。锐角、直角、钝角三角形的外心依次在内部、斜边中点、外部。“锐角三角形且外心在外部”矛盾，先请用户确认。

当前画板：
${listing}`
}
