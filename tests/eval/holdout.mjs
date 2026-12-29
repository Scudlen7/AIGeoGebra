// V1 is a fixed test set. Change the version before replacing tasks or their oracles.
const geometry = [
  {
    prompt: '作直线 l 经过 A(-1,1)、B(3,3)。从 P(4,-4) 向 l 作垂线 n，标出垂足 H，求点线距离 d。',
    commands: ['A=(-1,1)', 'B=(3,3)', 'P=(4,-4)', 'l=Line(A,B)', 'n=PerpendicularLine(P,l)', 'H=Intersect(l,n)', 'd=Distance(P,H)'],
    points: { A: [-1, 1], B: [3, 3], P: [4, -4], H: [1, 2] }, types: { l: 'line', n: 'line' },
    values: { d: 3*Math.sqrt(5) }, probes: { 'Distance(P,n)': 0, 'Distance(H,l)': 0, 'Distance(A,l)': 0, 'Distance(H,n)': 0 },
  },
  {
    prompt: '给定 A(-2,1)、B(4,3)，画线段 s=AB 和它的垂直平分线 l，求 l 与 x 轴的交点 T。',
    commands: ['A=(-2,1)', 'B=(4,3)', 's=Segment(A,B)', 'l=PerpendicularBisector(A,B)', 'T=Intersect(l,xAxis)'],
    points: { A: [-2, 1], B: [4, 3], T: [5/3, 0] }, types: { s: 'segment', l: 'line' },
    values: { s: Math.sqrt(40) }, probes: { 'Distance(T,l)': 0, 'Distance(Midpoint(A,B),l)': 0 },
  },
  {
    prompt: '画三角形 tri，三个顶点是 A(-3,-1)、B(6,2)、C(0,5)。标出重心 G，再量出 AG 的长度 len。',
    commands: ['A=(-3,-1)', 'B=(6,2)', 'C=(0,5)', 'tri=Polygon(A,B,C)', 'G=Centroid(tri)', 'len=Distance(A,G)'],
    points: { A: [-3, -1], B: [6, 2], C: [0, 5], G: [1, 2] }, types: { tri: 'triangle' }, values: { tri: 22.5, len: 5 },
  },
  {
    prompt: '等腰三角形 A(-5,0)、B(5,0)、C(0,12) 的内切圆记为 inc。画出三角形 tri 和 inc，标出内心 I，并求内切圆半径 r。',
    commands: ['A=(-5,0)', 'B=(5,0)', 'C=(0,12)', 'tri=Polygon(A,B,C)', 'inc=Incircle(A,B,C)', 'I=Center(inc)', 'r=Radius(inc)'],
    points: { A: [-5, 0], B: [5, 0], C: [0, 12], I: [0, 10/3] }, types: { tri: 'triangle', inc: 'circle' },
    values: { tri: 60, r: 10/3 }, probes: { 'Radius(inc)': 10/3, 'Distance(I,Center(inc))': 0 },
  },
  {
    prompt: '画圆 c，圆心 O(-2,1)，半径 5。用直线 l（y=4）截圆，左端点命名为 A、右端点命名为 B，并求弦长 len。',
    commands: ['O=(-2,1)', 'c=Circle(O,5)', 'l:y=4', 'A=Intersect(c,l,1)', 'B=Intersect(c,l,2)', 'len=Distance(A,B)'],
    points: { O: [-2, 1], A: [-6, 4], B: [2, 4] }, types: { c: 'circle', l: 'line' },
    values: { len: 8 }, probes: { 'Radius(c)': 5, 'Distance(O,Center(c))': 0, 'Distance(A,l)': 0, 'Distance(B,l)': 0 },
  },
  {
    prompt: '圆 c 和 u 的圆心分别为 A(0,0)、B(6,0)，半径都是 5。作出两圆及上交点 P、下交点 Q，求公共弦长 h。',
    commands: ['A=(0,0)', 'B=(6,0)', 'c=Circle(A,5)', 'u=Circle(B,5)', 'P=Intersect(c,u,(3,5))', 'Q=Intersect(c,u,(3,-5))', 'h=Distance(P,Q)'],
    points: { A: [0, 0], B: [6, 0], P: [3, 4], Q: [3, -4] }, types: { c: 'circle', u: 'circle' },
    values: { h: 8 }, probes: { 'Radius(c)': 5, 'Radius(u)': 5, 'Distance(A,Center(c))': 0, 'Distance(B,Center(u))': 0 },
  },
  {
    prompt: '过圆 c 的圆周点 T(4,3) 作切线 l，圆心 O 是原点，半径 5。标出切线与 x 轴的交点 X，求 XT 的长 d。',
    commands: ['O=(0,0)', 'T=(4,3)', 'c=Circle(O,T)', 'l=Tangent(T,c)', 'X=Intersect(l,xAxis)', 'd=Distance(X,T)'],
    points: { O: [0, 0], T: [4, 3], X: [25/4, 0] }, types: { c: 'circle', l: 'line' },
    values: { d: 15/4 }, probes: { 'Distance(T,l)': 0, 'Distance(X,l)': 0, 'Radius(c)': 5, 'Distance(O,Center(c))': 0 },
  },
  {
    prompt: '沿直线 l（y=2x）反射点 P(5,0)，标出像点 Q 和 PQ 中点 M，再画出线段 s=PQ。',
    commands: ['l:y=2*x', 'P=(5,0)', 'Q=Reflect(P,l)', 'M=Midpoint(P,Q)', 's=Segment(P,Q)'],
    points: { P: [5, 0], Q: [-3, 4], M: [1, 2] }, types: { l: 'line', s: 'segment' },
    values: { s: Math.sqrt(80) }, probes: { 'Distance(M,l)': 0, 'Distance(P,l)': Math.sqrt(20) },
  },
  {
    prompt: '把线段 s 的端点 A(3,1)、B(1,4) 绕 O(1,1) 逆时针旋转 90° 得 C、D，画出原线段和旋转后的线段 t。',
    commands: ['A=(3,1)', 'B=(1,4)', 'O=(1,1)', 's=Segment(A,B)', 'C=Rotate(A,90°,O)', 'D=Rotate(B,90°,O)', 't=Segment(C,D)'],
    points: { A: [3, 1], B: [1, 4], O: [1, 1], C: [1, 3], D: [-2, 1] }, types: { s: 'segment', t: 'segment' },
    values: { s: Math.sqrt(13), t: Math.sqrt(13) }, probes: { 'Distance(C,t)': 0, 'Distance(D,t)': 0 },
  },
  {
    prompt: '平行四边形相邻三个顶点依次是 A(1,-1)、B(7,1)、C(5,6)。补出 D，画四边形 quad，标出两条对角线的交点 M。',
    commands: ['A=(1,-1)', 'B=(7,1)', 'C=(5,6)', 'D=A+(C-B)', 'quad=Polygon(A,B,C,D)', 'M=Midpoint(A,C)'],
    points: { A: [1, -1], B: [7, 1], C: [5, 6], D: [-1, 4], M: [3, 2.5] }, types: { quad: 'quadrilateral' }, values: { quad: 34 },
  },
  {
    prompt: '画顶点 A(0,0)、B(8,0)、C(6,3)、D(1,3) 的梯形 trap。两腰 AD、BC 的中点分别记为 E、F，画出中位线 mid 并测量长度 len。',
    commands: ['A=(0,0)', 'B=(8,0)', 'C=(6,3)', 'D=(1,3)', 'trap=Polygon(A,B,C,D)', 'E=Midpoint(A,D)', 'F=Midpoint(B,C)', 'mid=Segment(E,F)', 'len=Distance(E,F)'],
    points: { A: [0, 0], B: [8, 0], C: [6, 3], D: [1, 3], E: [0.5, 1.5], F: [7, 1.5] },
    types: { trap: 'quadrilateral', mid: 'segment' }, values: { trap: 19.5, mid: 6.5, len: 6.5 },
  },
  {
    prompt: '三角形 A(1,1)、B(7,1)、C(4,5) 记作 tri。作出两条高所在直线（过 A 的叫 u，过 C 的叫 v），求垂心 H。',
    commands: ['A=(1,1)', 'B=(7,1)', 'C=(4,5)', 'tri=Polygon(A,B,C)', 'u=PerpendicularLine(A,Line(B,C))', 'v=PerpendicularLine(C,Line(A,B))', 'H=Intersect(u,v)'],
    points: { A: [1, 1], B: [7, 1], C: [4, 5], H: [4, 3.25] }, types: { tri: 'triangle', u: 'line', v: 'line' },
    values: { tri: 12 }, probes: { 'Distance(A,u)': 0, 'Distance(H,u)': 0, 'Distance(C,v)': 0, 'Distance(H,v)': 0 },
  },
  {
    prompt: 'A(-4,-2)、B(2,6) 是圆 c 的一条直径的端点，画出圆和圆心 O，圆周长记作 len，面积记作 area。',
    commands: ['A=(-4,-2)', 'B=(2,6)', 'O=Midpoint(A,B)', 'c=Circle(O,A)', 'len=2*pi*Radius(c)', 'area=Area(c)'],
    points: { A: [-4, -2], B: [2, 6], O: [-1, 2] }, types: { c: 'circle' },
    values: { len: 10*Math.PI, area: 25*Math.PI }, probes: { 'Radius(c)': 5, 'Distance(O,Center(c))': 0 },
  },
  {
    prompt: '以 A(-1,2)、B(5,2) 为一边，在其上方作等边三角形 tri。第三个顶点记为 C，作 C 到 AB 的高线段 heightSeg。',
    commands: ['A=(-1,2)', 'B=(5,2)', 'tri=Polygon(A,B,3)', 'M=Midpoint(A,B)', 'heightSeg=Segment(C,M)'],
    points: { A: [-1, 2], B: [5, 2], C: [2, 2+3*Math.sqrt(3)] }, types: { tri: ['triangle', 'polygon'], heightSeg: 'segment' },
    values: { tri: 9*Math.sqrt(3), heightSeg: 3*Math.sqrt(3) }, probes: { 'Distance(C,heightSeg)': 0, 'Distance(Midpoint(A,B),heightSeg)': 0 },
  },
  {
    prompt: '作三角形 tri，顶点 A(-1,0)、B(5,0)、C(2,6)。过 AB 中点 M 作平行于 AC 的直线 l，与 BC 相交于 N，求 MN 长 len。',
    commands: ['A=(-1,0)', 'B=(5,0)', 'C=(2,6)', 'tri=Polygon(A,B,C)', 'M=Midpoint(A,B)', 'l=Line(M,Line(A,C))', 'N=Intersect(l,Line(B,C))', 'len=Distance(M,N)'],
    points: { A: [-1, 0], B: [5, 0], C: [2, 6], M: [2, 0], N: [3.5, 3] }, types: { tri: 'triangle', l: 'line' },
    values: { tri: 18, len: Math.sqrt(45)/2 }, probes: { 'Distance(M,l)': 0, 'Distance(N,l)': 0 },
  },
  {
    prompt: '以 O(1,-2) 为位似中心，把点 A(3,2) 按比例 -1.5 变换到 B。标出 O、A、B，并画出线段 s=AB。',
    commands: ['O=(1,-2)', 'A=(3,2)', 'B=Dilate(A,-1.5,O)', 's=Segment(A,B)'],
    points: { O: [1, -2], A: [3, 2], B: [-2, -8] }, types: { s: 'segment' }, values: { s: 5*Math.sqrt(5) },
  },
  {
    prompt: '画以 A(0,0)、B(5,0)、C(0,5) 为顶点的三角形 tri。作过 A 的内角平分直线 bis，标出它与 BC 的交点 D，量出 AD 的长 len。',
    commands: ['A=(0,0)', 'B=(5,0)', 'C=(0,5)', 'tri=Polygon(A,B,C)', 'bis=AngleBisector(B,A,C)', 'D=Intersect(bis,Line(B,C))', 'len=Distance(A,D)'],
    points: { A: [0, 0], B: [5, 0], C: [0, 5], D: [2.5, 2.5] }, types: { tri: 'triangle', bis: 'line' },
    values: { tri: 12.5, len: Math.sqrt(12.5) }, probes: { 'Distance(A,bis)': 0, 'Distance(D,bis)': 0 },
  },
  {
    prompt: '以 O(1,1) 为圆心作同心圆 inner、outer，半径分别为 2、5。计算圆环面积 ring，并标出外圆最右点 R。',
    commands: ['O=(1,1)', 'inner=Circle(O,2)', 'outer=Circle(O,5)', 'ring=Area(outer)-Area(inner)', 'R=(6,1)'],
    points: { O: [1, 1], R: [6, 1] }, types: { inner: 'circle', outer: 'circle' }, values: { ring: 21*Math.PI },
    probes: { 'Radius(inner)': 2, 'Radius(outer)': 5, 'Distance(O,Center(inner))': 0, 'Distance(O,Center(outer))': 0 },
  },
  {
    prompt: '作点 A(-3,2)、B(9,7)，在 AB 内部取 P 使 AP:PB=2:3。分别画出线段 u=AP、v=PB，计算长度比 ratio。',
    commands: ['A=(-3,2)', 'B=(9,7)', 'P=A+2/5*(B-A)', 'u=Segment(A,P)', 'v=Segment(P,B)', 'ratio=u/v'],
    points: { A: [-3, 2], B: [9, 7], P: [1.8, 4] }, types: { u: 'segment', v: 'segment' }, values: { u: 5.2, v: 7.8, ratio: 2/3 },
  },
  {
    prompt: '以 A(-2,3) 为圆心、半径 3 画圆 c。点 P 沿 c 运动，点 B(6,-1) 不动。作 PB 中点 Q 并用轨迹工具画出它的轨迹 k，再标出轨迹圆心 M。',
    commands: ['A=(-2,3)', 'B=(6,-1)', 'c=Circle(A,3)', 'P=Point(c)', 'Q=Midpoint(P,B)', 'k=Locus(Q,P)', 'M=Midpoint(A,B)'],
    points: { A: [-2, 3], B: [6, -1], M: [2, 1] }, types: { c: 'circle', P: 'point', Q: 'point', k: 'locus' }, locus: { radius: 3 },
  },
]

const space = [
  {
    prompt: '画出空间三角形 tri，顶点 A(1,1,1)、B(4,1,1)、C(1,5,4)。再画出它所在的平面 pl，测量面积 area。',
    commands: ['A=(1,1,1)', 'B=(4,1,1)', 'C=(1,5,4)', 'tri=Polygon(A,B,C)', 'pl=Plane(A,B,C)', 'area=Area(tri)'],
    points: { A: [1, 1,1], B: [4, 1,1], C: [1, 5,4] }, types: { tri: 'triangle', pl: 'plane' }, values: { tri: 7.5, area: 7.5 },
    probes: { 'Distance(A,pl)': 0, 'Distance(B,pl)': 0, 'Distance(C,pl)': 0 },
  },
  {
    prompt: '平面 pl 经过 A(6,0,0)、B(0,6,0)、C(0,0,6)。从原点 O 作垂线 n，标出垂足 H，求 OH 的长 h。',
    commands: ['A=(6,0,0)', 'B=(0,6,0)', 'C=(0,0,6)', 'O=(0,0,0)', 'pl=Plane(A,B,C)', 'n=PerpendicularLine(O,pl)', 'H=Intersect(n,pl)', 'h=Distance(O,H)'],
    points: { A: [6, 0,0], B: [0, 6,0], C: [0, 0,6], O: [0, 0,0], H: [2, 2,2] }, types: { pl: 'plane', n: 'line' },
    values: { h: Math.sqrt(12) }, probes: { 'Distance(H,pl)': 0, 'Distance(O,n)': 0, 'Distance(H,n)': 0 },
  },
  {
    prompt: '连接 A(-1,3,0) 和 B(7,-1,4) 得线段 s。过 s 中点 M 作垂直于 AB 的平面 pl，求 A 到 pl 的距离 d。',
    commands: ['A=(-1,3,0)', 'B=(7,-1,4)', 's=Segment(A,B)', 'M=Midpoint(A,B)', 'pl=PerpendicularPlane(M,s)', 'd=Distance(A,pl)'],
    points: { A: [-1, 3,0], B: [7, -1,4], M: [3, 1,2] }, types: { s: 'segment', pl: 'plane' },
    values: { s: Math.sqrt(96), d: Math.sqrt(24) }, probes: { 'Distance(M,pl)': 0, 'Distance(A,pl)': Math.sqrt(24) },
  },
  {
    prompt: '作空间直线 l，经过 U(-2,0,1)、V(4,6,4)。画出由 A(0,0,3)、B(4,0,3)、C(0,4,3) 决定的平面 pl，求 l 与 pl 的交点 P 以及 UP 的长度 d。',
    commands: ['U=(-2,0,1)', 'V=(4,6,4)', 'A=(0,0,3)', 'B=(4,0,3)', 'C=(0,4,3)', 'l=Line(U,V)', 'pl=Plane(A,B,C)', 'P=Intersect(l,pl)', 'd=Distance(U,P)'],
    points: { U: [-2, 0,1], V: [4, 6,4], A: [0, 0,3], B: [4, 0,3], C: [0, 4,3], P: [2, 4,3] },
    types: { l: 'line', pl: 'plane' }, values: { d: 6 }, probes: { 'Distance(P,l)': 0, 'Distance(P,pl)': 0 },
  },
  {
    prompt: '在空间中以 O(2,-1,1) 为球心，球面经过 A(4,1,2)。画出球 sph、半径线段 s，并求球体积 vol。',
    commands: ['O=(2,-1,1)', 'A=(4,1,2)', 'sph=Sphere(O,A)', 's=Segment(O,A)', 'vol=Volume(sph)'],
    points: { O: [2, -1,1], A: [4, 1,2] }, types: { sph: 'sphere', s: 'segment' },
    values: { s: 3, vol: 36*Math.PI }, probes: { 'Radius(sph)': 3, 'Distance(O,Center(sph))': 0 },
  },
  {
    prompt: '建圆柱 cyl，两底面圆心 A(-2,1,0)、B(1,5,0)，半径 2。测量高 h 和体积 vol。',
    commands: ['A=(-2,1,0)', 'B=(1,5,0)', 'cyl=Cylinder(A,B,2)', 'h=Distance(A,B)', 'vol=Volume(cyl)'],
    points: { A: [-2, 1,0], B: [1, 5,0] }, types: { cyl: 'cylinder' }, values: { h: 5, vol: 20*Math.PI },
    probes: { 'Volume(cyl)': 20*Math.PI },
  },
  {
    prompt: '以 A(0,0,-1) 为底面圆心、B(0,0,5) 为顶点、底面半径为 3，作圆锥 con，求体积 vol。标出轴线段的中点 M。',
    commands: ['A=(0,0,-1)', 'B=(0,0,5)', 'con=Cone(A,B,3)', 'vol=Volume(con)', 'M=Midpoint(A,B)'],
    points: { A: [0, 0,-1], B: [0, 0,5], M: [0, 0,2] }, types: { con: 'cone' }, values: { vol: 18*Math.PI },
    probes: { 'Volume(con)': 18*Math.PI },
  },
  {
    prompt: '三棱柱 prismOne 的底面为 A(0,0,0)、B(6,0,0)、C(2,3,0)，A 对应的上顶点为 D(1,1,4)。画出斜棱柱，求体积 vol 和侧棱长 len。',
    commands: ['A=(0,0,0)', 'B=(6,0,0)', 'C=(2,3,0)', 'D=(1,1,4)', 'prismOne=Prism(A,B,C,D)', 'vol=Volume(prismOne)', 'len=Distance(A,D)'],
    points: { A: [0, 0,0], B: [6, 0,0], C: [2, 3,0], D: [1, 1,4] }, types: { prismOne: 'prism' },
    values: { prismOne: 36, vol: 36, len: Math.sqrt(18) },
  },
  {
    prompt: '作底面在 z=1 的三棱锥 pyr。底面顶点 A(1,0,1)、B(6,0,1)、C(1,4,1)，顶点 D(2,2,7)。求体积 vol、底面积 baseArea 和它们的商 ratio=vol/baseArea。',
    commands: ['A=(1,0,1)', 'B=(6,0,1)', 'C=(1,4,1)', 'D=(2,2,7)', 'pyr=Pyramid(A,B,C,D)', 'vol=Volume(pyr)', 'baseArea=Area(A,B,C)', 'ratio=vol/baseArea'],
    points: { A: [1, 0,1], B: [6, 0,1], C: [1, 4,1], D: [2, 2,7] }, types: { pyr: 'pyramid' },
    values: { pyr: 20, vol: 20, baseArea: 10, ratio: 2 },
  },
  {
    prompt: '底面正方形顶点依次为 A(-2,-2,0)、B(2,-2,0)、C(2,2,0)、D(-2,2,0)。作顶点为 T(0,0,3) 的四棱锥 roof，求体积 vol 和侧面 ABT 的面积 sideArea。',
    commands: ['A=(-2,-2,0)', 'B=(2,-2,0)', 'C=(2,2,0)', 'D=(-2,2,0)', 'T=(0,0,3)', 'roof=Pyramid(A,B,C,D,T)', 'vol=Volume(roof)', 'sideArea=Area(A,B,T)'],
    points: { A: [-2, -2,0], B: [2, -2,0], C: [2, 2,0], D: [-2, 2,0], T: [0, 0,3] },
    types: { roof: 'pyramid' }, values: { roof: 16, vol: 16, sideArea: 2*Math.sqrt(13) },
  },
  {
    prompt: 'A(-1,0,0)、B(2,0,0)、C(2,3,0) 是正方体 box 底面顺次三个顶点。向上建正方体，标出体心 M，求体积 vol 和 A 到 M 的距离 d。',
    commands: ['A=(-1,0,0)', 'B=(2,0,0)', 'C=(2,3,0)', 'box=Cube(A,B,C)', 'M=Midpoint(A,G)', 'vol=Volume(box)', 'd=Distance(A,M)'],
    points: { A: [-1, 0,0], B: [2, 0,0], C: [2, 3,0], M: [0.5, 1.5, 1.5] },
    types: { box: 'cube' }, values: { box: 27, vol: 27, d: 1.5*Math.sqrt(3) },
  },
  {
    prompt: '空间三角形 tri 的顶点为 A(-1,1,2)、B(5,1,2)、C(2,5,5)。标出 AB 中点 M，画出中线 s=CM 并测量长度 len。',
    commands: ['A=(-1,1,2)', 'B=(5,1,2)', 'C=(2,5,5)', 'tri=Polygon(A,B,C)', 'M=Midpoint(A,B)', 's=Segment(C,M)', 'len=Distance(C,M)'],
    points: { A: [-1, 1,2], B: [5, 1,2], C: [2, 5,5], M: [2, 1,2] }, types: { tri: 'triangle', s: 'segment' },
    values: { tri: 15, s: 5, len: 5 },
  },
  {
    prompt: '画空间直线 l 经过 A(1,2,3)、B(3,4,4)。标出 P(0,0,0)，求 P 到直线 l 的垂足 H 和距离 d。',
    commands: ['A=(1,2,3)', 'B=(3,4,4)', 'P=(0,0,0)', 'l=Line(A,B)', 'pl=PerpendicularPlane(P,l)', 'H=Intersect(l,pl)', 'd=Distance(P,H)'],
    points: { A: [1, 2,3], B: [3, 4,4], P: [0, 0,0], H: [-1, 0,2] }, types: { l: 'line' },
    values: { d: Math.sqrt(5) }, probes: { 'Distance(H,l)': 0, 'Distance(B,l)': 0 },
  },
  {
    prompt: '用参数 A(0,0,0)、B(2,0,0)、C(1,√3,0) 构造正四面体 tet，测量棱长 len 和体积 vol。',
    commands: ['A=(0,0,0)', 'B=(2,0,0)', 'C=(1,sqrt(3),0)', 'tet=Tetrahedron(A,B,C)', 'len=Distance(A,B)', 'vol=Volume(tet)'],
    points: { A: [0, 0,0], B: [2, 0,0], C: [1,Math.sqrt(3),0] }, types: { tet: 'tetrahedron' },
    values: { tet: 2*Math.sqrt(2)/3, len: 2, vol: 2*Math.sqrt(2)/3 },
  },
  {
    prompt: '以 A(1,-2,1)、B(3,0,5) 为直径两端作球 sph，球心标成 O，并求半径 r。',
    commands: ['A=(1,-2,1)', 'B=(3,0,5)', 'O=Midpoint(A,B)', 'sph=Sphere(O,A)', 'r=Distance(O,A)'],
    points: { A: [1, -2,1], B: [3, 0,5], O: [2, -1,3] }, types: { sph: 'sphere' },
    values: { r: Math.sqrt(6) }, probes: { 'Radius(sph)': Math.sqrt(6), 'Distance(O,Center(sph))': 0 },
  },
  {
    prompt: '画马鞍面 f(x,y)=x²-2y²。标出曲面上横纵坐标分别为 (2,1) 和 (-1,2) 的点 A、B，求两点空间距离 len。',
    commands: ['f(x,y)=x^2-2*y^2', 'A=(2,1,f(2,1))', 'B=(-1,2,f(-1,2))', 'len=Distance(A,B)'],
    points: { A: [2, 1,2], B: [-1, 2,-7] }, types: { f: 'multivariablefunction' },
    values: { len: Math.sqrt(91) }, probes: { 'f(1,0)': 1, 'f(0,1)': -2, 'f(-2,-3)': -14 },
  },
]

const graphing = [
  {
    prompt: '画抛物线 f(x)=2x²+8x+3，标出顶点 V 和 y 轴截点 Y。',
    commands: ['f(x)=2*x^2+8*x+3', 'V=Extremum(f)', 'Y=(0,f(0))'],
    functions: { f: { '-3': -3, '-2': -5, 0: 3, 1: 13 } }, points: { V: [-2, -5], Y: [0, 3] },
  },
  {
    prompt: '画函数 f(x)=(x+3)(x-1)(x-4)，按横坐标从小到大标出三个零点 A、B、C。',
    commands: ['f(x)=(x+3)*(x-1)*(x-4)', 'A=Root(f,-4,-2)', 'B=Root(f,0,2)', 'C=Root(f,3,5)'],
    functions: { f: { '-4': -40, '-2': 18, 0: 12, 2: -10, 5: 32 } }, points: { A: [-3, 0], B: [1, 0], C: [4, 0] },
  },
  {
    prompt: '画出 f(x)=3x-7 与 g(x)=5-2x，标出交点 P。把两直线在 y 轴上截距的差的绝对值记作 d。',
    commands: ['f(x)=3*x-7', 'g(x)=5-2*x', 'P=Intersect(f,g)', 'd=abs(f(0)-g(0))'],
    functions: { f: { '-1': -10, 0: -7, 3: 2 }, g: { '-1': 7, 0: 5, 3: -1 } }, points: { P: [2.4, 0.2] }, values: { d: 12 },
  },
  {
    prompt: '画 f(x)=2^x 及其反函数 g(x)，标出 f 上横坐标为 3 的点 P 和 g 上对应的对称点 Q。',
    commands: ['f(x)=2^x', 'g(x)=ln(x)/ln(2)', 'P=(3,f(3))', 'Q=(8,g(8))'],
    functions: { f: { '-2': 0.25, 0: 1, 2: 4, 3: 8 }, g: { 0.5: -1, 1: 0, 4: 2, 8: 3 } }, points: { P: [3, 8], Q: [8, 3] },
  },
  {
    prompt: '画出 f(x)=|2x+4|-6，标出折点 V 以及左右两个零点 A、B。',
    commands: ['f(x)=abs(2*x+4)-6', 'V=(-2,f(-2))', 'A=Root(f,-6,-4)', 'B=Root(f,0,2)'],
    functions: { f: { '-6': 2, '-3': -4, '-2': -6, 0: -2, 2: 2 } }, points: { V: [-2, -6], A: [-5, 0], B: [1, 0] },
  },
  {
    prompt: '画根式函数 f(x)=√(x+4)-1，标出定义域左端对应的点 A 和零点 B，再求 f(12) 并记作 v。',
    commands: ['f(x)=sqrt(x+4)-1', 'A=(-4,f(-4))', 'B=(-3,0)', 'v=f(12)'],
    functions: { f: { '-4': -1, '-3': 0, 0: 1, 5: 2, 12: 3 } }, points: { A: [-4, -1], B: [-3, 0] }, values: { v: 3 },
  },
  {
    prompt: '画 f(x)=2sin(2x)+1（x 用弧度）。在第一个周期 [0,π] 内标出最高点 M 和最低点 N。',
    commands: ['f(x)=2*sin(2*x)+1', 'M=(pi/4,f(pi/4))', 'N=(3*pi/4,f(3*pi/4))'],
    functions: { f: { 0: 1, 0.25: 1+2*Math.sin(0.5), 1: 1+2*Math.sin(2), 2: 1+2*Math.sin(4) } },
    points: { M: [Math.PI/4, 3], N: [3*Math.PI/4, -1] },
  },
  {
    prompt: '画双曲线 f(x)=6/(x-1)+2，标出它和 x 轴、y 轴的交点 X、Y，并求两点距离 d。',
    commands: ['f(x)=6/(x-1)+2', 'X=(-2,0)', 'Y=(0,f(0))', 'd=sqrt((x(X)-x(Y))^2+(y(X)-y(Y))^2)'],
    functions: { f: { '-5': 1, '-2': 0, 0: -4, 2: 8, 4: 4 } }, points: { X: [-2, 0], Y: [0, -4] }, values: { d: Math.sqrt(20) },
  },
  {
    prompt: '画抛物线 f(x)=9-x² 和直线 g(x)=2x+1，标出左交点 A、右交点 B 及弦 AB 的中点 M。',
    commands: ['f(x)=9-x^2', 'g(x)=2*x+1', 'A=Intersect(f,g,1)', 'B=Intersect(f,g,2)', 'M=(A+B)/2'],
    functions: { f: { '-4': -7, 0: 9, 1: 8, 3: 0 }, g: { '-2': -3, 0: 1, 1: 3 } },
    points: { A: [-4, -7], B: [2, 5], M: [-1, -1] },
  },
  {
    prompt: '画出 f(x)=x³，再将其图像向右平移 2、向下平移 3 得 g(x)。同时保留两条曲线，标出 g 的拐点 I。',
    commands: ['f(x)=x^3', 'g(x)=f(x-2)-3', 'I=(2,g(2))'],
    functions: { f: { '-2': -8, '-1': -1, 0: 0, 2: 8 }, g: { 0: -11, 1: -4, 2: -3, 3: -2, 4: 5 } }, points: { I: [2, -3] },
  },
  {
    prompt: '画 f(x)=x²+2x，在横坐标为 -2 的点 P 处作切线，用函数 g(x) 表示这条切线，再标出切线与 y 轴的交点 B。',
    commands: ['f(x)=x^2+2*x', 'P=(-2,f(-2))', 'g(x)=-2*x-4', 'B=(0,g(0))'],
    functions: { f: { '-3': 3, '-1': -1, 0: 0, 2: 8 }, g: { '-2': 0, 0: -4, 1: -6 } }, points: { P: [-2, 0], B: [0, -4] },
  },
  {
    prompt: '画分段函数 f，x<0 时 f(x)=x²+1，x≥0 时 f(x)=2x-1。把 f(-2)、f(0)、f(3) 分别记作 a、b、c。',
    commands: ['f(x)=If(x<0,x^2+1,2*x-1)', 'a=f(-2)', 'b=f(0)', 'c=f(3)'],
    functions: { f: { '-3': 10, '-0.5': 1.25, 0: -1, 0.5: 0, 2: 3 } }, values: { a: 5, b: -1, c: 5 },
  },
  {
    prompt: '画 f(x)=x³-6x²+9x+1 及导函数 g(x)。标出原函数的极大值点 M、极小值点 N。',
    commands: ['f(x)=x^3-6*x^2+9*x+1', 'g(x)=3*x^2-12*x+9', 'M=(1,f(1))', 'N=(3,f(3))'],
    functions: { f: { '-1': -15, 0: 1, 1: 5, 2: 3, 4: 5 }, g: { 0: 9, 1: 0, 2: -3, 4: 9 } }, points: { M: [1, 5], N: [3, 1] },
  },
  {
    prompt: '画 f(x)=ln(x+1) 和 g(x)=ln(3)，标出交点 P。再求 f(e²-1)，结果记作 a。',
    commands: ['f(x)=ln(x+1)', 'g(x)=ln(3)', 'P=(2,f(2))', 'a=f(exp(2)-1)'],
    functions: { f: { '-0.5': -Math.LN2, 0: 0, 2: Math.log(3), 3: Math.log(4) }, g: { '-1': Math.log(3), 0: Math.log(3), 2: Math.log(3) } },
    points: { P: [2,Math.log(3)] }, values: { a: 2 },
  },
  {
    prompt: '作函数 f(x)=x²-2 和 g(x)=2x+3，再绘制复合函数 h(x)=f(g(x))，标出 h 的顶点 V。',
    commands: ['f(x)=x^2-2', 'g(x)=2*x+3', 'h(x)=f(g(x))', 'V=(-1.5,h(-1.5))'],
    functions: { f: { '-2': 2, 0: -2, 1: -1 }, g: { '-2': -1, 0: 3, 1: 5 }, h: { '-2': -1, '-1.5': -2, 0: 7, 1: 23 } },
    points: { V: [-1.5, -2] },
  },
  {
    prompt: '画四次函数 f(x)=(x²-4)²，标出两个极小值点（从左往右 A、B）及中间的极大值点 C。',
    commands: ['f(x)=(x^2-4)^2', 'A=(-2,f(-2))', 'B=(2,f(2))', 'C=(0,f(0))'],
    functions: { f: { '-3': 25, '-2': 0, '-1': 9, 0: 16, 1: 9, 3: 25 } }, points: { A: [-2, 0], B: [2, 0], C: [0, 16] },
  },
]

// Expected probabilities were computed separately with SciPy, not the reference commands.
const probability = [
  {
    prompt: '独立投篮 12 次，每次命中概率 0.2。至少命中 3 次的概率是多少？结果记作 p。',
    commands: ['p=1-BinomialDist(12,0.2,2,true)'], values: { p: 0.4416542515200006 },
  },
  {
    prompt: '某产品次品率为 8%，随机独立抽 15 件，至多两件次品就接收。求接收概率 p。',
    commands: ['p=BinomialDist(15,0.08,2,true)'], values: { p: 0.8870348681872701 },
  },
  {
    prompt: '某队每场独立获胜的概率是 65%。八场恰好胜负各半的概率记作 p，求 p。',
    commands: ['p=BinomialDist(8,0.65,4,false)'], values: { p: 0.1875096589843751 },
  },
  {
    prompt: 'X 服从二项分布 B(18,0.45)，求 P(4<X≤9)，结果命名为 p。',
    commands: ['p=BinomialDist(18,0.45,9,true)-BinomialDist(18,0.45,4,true)'], values: { p: 0.7062110210283516 },
  },
  {
    prompt: '每页错字数服从均值 1.7 的泊松分布。一页正好有两个错字的概率 p 是多少？',
    commands: ['p=Poisson(1.7,2,false)'], values: { p: 0.26397769225620155 },
  },
  {
    prompt: 'N 服从参数 4.2 的泊松分布。算出 3≤N<7 的概率，命名为 p。',
    commands: ['p=Poisson(4.2,6,true)-Poisson(4.2,2,true)'], values: { p: 0.6572260089268209 },
  },
  {
    prompt: '来电服从齐次泊松过程，平均每小时 10 通。接下来 15 分钟至少有一通的概率为多少？存成 p。',
    commands: ['p=1-Poisson(2.5,0,true)'], values: { p: 0.9179150013761012 },
  },
  {
    prompt: '成绩近似正态分布，均值 60，方差 64。超过 72 分的概率是多少？记为 p。',
    commands: ['p=1-Normal(60,8,72,true)'], values: { p: 0.06680720126885806 },
  },
  {
    prompt: '包装重量服从均值 500 克、标准差 25 克的正态分布。合格范围是 480 到 530 克，求合格率 p。',
    commands: ['p=Normal(500,25,530,true)-Normal(500,25,480,true)'], values: { p: 0.6730749311948951 },
  },
  {
    prompt: '路程时间服从正态分布，平均 40 分钟，标准差 6 分钟。要有九成把握按时到达，至少要预留多少分钟？连续分位数命名为 q，不取整。',
    commands: ['q=InverseNormal(40,6,0.9)'], values: { q: 47.6893093932676 },
  },
  {
    prompt: '等待时间是均值 5 分钟的指数分布。求等待超过 9 分钟的概率 p。',
    commands: ['p=1-Exponential(0.2,9,true)'], values: { p: 0.16529888822158653 },
  },
  {
    prompt: '袋中有 9 个红球和 15 个黑球，不放回抽 5 个。求恰好抽到 2 个红球的概率 p。',
    commands: ['p=HyperGeometric(24,9,5,2,false)'], values: { p: 0.38537549407114624 },
  },
  {
    prompt: 'T 服从自由度为 12 的 t 分布，计算双侧尾概率 P(|T|≥2.3)，命名为 p。',
    commands: ['p=2*(1-TDistribution(12,2.3,true))'], values: { p: 0.04019757371346061 },
  },
  {
    prompt: '自由度是 6 的卡方分布，右尾面积为 0.05 的临界值是多少？保存为 q。',
    commands: ['q=InverseChiSquared(6,0.95)'], values: { q: 12.591587243743977 },
  },
  {
    prompt: 'Y 服从 F 分布，分子、分母自由度依次为 5、10。求 P(Y≤2)，记作 p。',
    commands: ['p=FDistribution(5,10,2,true)'], values: { p: 0.8358050491002611 },
  },
  {
    prompt: '6 次独立试验成功率均为 0.25，已知至少一次成功，求至少两次成功的条件概率 p。',
    commands: ['p=(1-BinomialDist(6,0.25,1,true))/(1-BinomialDist(6,0.25,0,true))'], values: { p: 0.5669735669735669 },
  },
]

const scientific = [
  {
    prompt: '角度制下算 sin(15°)cos(75°)+cos(15°)sin(75°)，结果命名为 a。',
    commands: ['a=sin(15°)*cos(75°)+cos(15°)*sin(75°)'], values: { a: 1 },
  },
  {
    prompt: '坡道水平长度是 12 米，仰角 28°。用科学计算器求上升高度 h 和坡道长度 len，不提前四舍五入。',
    commands: ['h=12*tan(28°)', 'len=12/cos(28°)'], values: { h: 6.380513179937745, len: 13.59084060826847 },
  },
  {
    prompt: '两边长为 5 和 8，夹角 60°。用余弦定理在计算器算出第三边长 a，再算三角形面积 b。',
    commands: ['a=sqrt(5^2+8^2-2*5*8*cos(60°))', 'b=5*8*sin(60°)/2'], values: { a: 7, b: 10*Math.sqrt(3) },
  },
  {
    prompt: '用弧度制求 (1-cos(π/4))/sin(π/4)，结果命名为 a。', angleUnit: 'radian',
    commands: ['a=(1-cos(pi/4))/sin(pi/4)'], values: { a: Math.SQRT2-1 },
  },
  {
    prompt: '用弧度制求 tan(-π/3)²+2sin(7π/6)，结果记为 a。', angleUnit: 'radian',
    commands: ['a=tan(-pi/3)^2+2*sin(7*pi/6)'], values: { a: 2 },
  },
  {
    prompt: '计算 log₂(40)-log₂(5)+ln(√e)，把结果记为 a。',
    commands: ['a=ln(40)/ln(2)-ln(5)/ln(2)+ln(sqrt(e))'], values: { a: 3.5 },
  },
  {
    prompt: '某种物质的量为 80×exp(-0.12t)。在 t=8 时的量记作 a，衰减到初始量一半所需时间记作 b，分别求出。',
    commands: ['a=80*exp(-0.12*8)', 'b=ln(2)/0.12'], values: { a: 80*Math.exp(-0.96), b: Math.LN2/0.12 },
  },
  {
    prompt: '从 12 人里选 4 人有多少种选法？再把这 4 人排成一列，共有多少种选人和排列方案？分别记作 a、b。',
    commands: ['a=12!/(4!*8!)', 'b=a*4!'], values: { a: 495, b: 11880 },
  },
  {
    prompt: '算出 2.4×10⁻³ 与 8×10⁻⁵ 的商 a，再对 a 的平方根向上取整，记作 b。',
    commands: ['a=(2.4*10^(-3))/(8*10^(-5))', 'b=ceil(sqrt(a))'], values: { a: 30, b: 6 },
  },
  {
    prompt: '将 -3.8 向下取整，再减去把 -1.2 向上取整的结果。差记为 a，绝对值记为 b。',
    commands: ['a=floor(-3.8)-ceil(-1.2)', 'b=abs(a)'], values: { a: -3, b: 3 },
  },
  {
    prompt: '已知两直角边 7 和 24，在科学计算器中求斜边 c，再求内切圆半径 r。',
    commands: ['c=sqrt(7^2+24^2)', 'r=(7+24-c)/2'], values: { c: 25, r: 3 },
  },
  {
    prompt: '把 1/(√7-√5) 和 (√7+√5)/2 分别记为 a、b。算出二者的差 d=a-b。',
    commands: ['a=1/(sqrt(7)-sqrt(5))', 'b=(sqrt(7)+sqrt(5))/2', 'd=a-b'],
    values: { a: (Math.sqrt(7)+Math.sqrt(5))/2, b: (Math.sqrt(7)+Math.sqrt(5))/2, d: 0 },
  },
  {
    prompt: '计算等比数列首项 3、公比 0.8 的前 12 项和 a，另求无穷和与它的差 b。',
    commands: ['a=3*(1-0.8^12)/(1-0.8)', 'b=3/(1-0.8)-a'], values: { a: 15*(1-0.8**12), b: 15*0.8**12 },
  },
  {
    prompt: '角度制下计算 (1+tan(22.5°)²)cos(22.5°)²，然后加上以 10 为底的 log(0.001)，结果命名为 a。',
    commands: ['a=(1+tan(22.5°)^2)*cos(22.5°)^2+log(0.001)'], values: { a: -2 },
  },
  {
    prompt: '长为 6 的半径对应圆心角 5π/6 弧度，求扇形弧长 len 及扣掉等腰三角形后的弓形面积 area。', angleUnit: 'radian',
    commands: ['len=6*5*pi/6', 'area=6^2*(5*pi/6-sin(5*pi/6))/2'], values: { len: 5*Math.PI, area: 15*Math.PI-9 },
  },
  {
    prompt: '一批数据 2、3、7、8，求平均数 m 和总体标准差 s，分母用 4。',
    commands: ['m=(2+3+7+8)/4', 's=sqrt(((2-m)^2+(3-m)^2+(7-m)^2+(8-m)^2)/4)'], values: { m: 5, s: Math.sqrt(6.5) },
  },
]

const cas = [
  {
    prompt: '精确计算 (7/12-2/9)/(5/6+1/3)。',
    commands: ['ans=(7/12-2/9)/(5/6+1/3)'], exact: /^13\s*\/\s*42$/,
  },
  {
    prompt: '解方程 2x²-5x-3=0，列出全部实根。',
    commands: ['ans=Solve(2*x^2-5*x-3=0,x)'], exact: /^\{x = -1 \/ 2, x = 3\}$/,
  },
  {
    prompt: '求三次方程 x³-4x=0 的所有实根。',
    commands: ['ans=Solve(x^3-4*x=0,x)'], exact: /^\{x = -2, x = 0, x = 2\}$/,
  },
  {
    prompt: '求方程组 2x+y=7、x-y=2 的精确解。',
    commands: ['ans=Solve({2*x+y=7,x-y=2},{x,y})'], exact: /^\{\{x = 3, y = 1\}\}$/,
  },
  {
    prompt: '将多项式 (2x-1)³ 展开并合并同类项。',
    commands: ['ans=Expand((2*x-1)^3)'], exact: /^8x³ - 12x² \+ 6x - 1$/,
  },
  {
    prompt: '将 x²-9x+20 在整数范围内因式分解。',
    commands: ['ans=Factor(x^2-9*x+20)'], exact: /^(?:\(x - 5\) \(x - 4\)|\(x - 4\) \(x - 5\))$/,
  },
  {
    prompt: '化简 (x²-9)/(x-3)，已知 x≠3。',
    commands: ['ans=Simplify((x^2-9)/(x-3))'], exact: /^x \+ 3$/,
  },
  {
    prompt: '求 3x⁴-2x³+5x-8 关于 x 的一阶导数。',
    commands: ['ans=Derivative(3*x^4-2*x^3+5*x-8,x)'], exact: /^12x³ - 6x² \+ 5$/,
  },
  {
    prompt: '求 x⁵-4x³+2 的二阶导数。',
    commands: ['ans=Derivative(x^5-4*x^3+2,x,2)'], exact: /^20x³ - 24x$/,
  },
  {
    prompt: '精确计算定积分，从 -1 到 2 积分 (2x²-3x+1) dx。',
    commands: ['ans=Integral(2*x^2-3*x+1,x,-1,2)'], exact: /^9\s*\/\s*2$/,
  },
  {
    prompt: '精确求抛物线 y=2x-x² 在区间 [0, 2] 上与 x 轴围成的面积。',
    commands: ['ans=Integral(2*x-x^2,x,0,2)'], exact: /^4\s*\/\s*3$/,
  },
  {
    prompt: '求极限，当 x 趋近 0 时，sin(5x)/sin(2x) 的极限是多少？',
    commands: ['ans=Limit(sin(5*x)/sin(2*x),x,0)'], exact: /^5\s*\/\s*2$/,
  },
  {
    prompt: '求 (x³-8)/(x-2) 在 x 趋向 2 时的极限。',
    commands: ['ans=Limit((x^3-8)/(x-2),x,2)'], exact: /^12$/,
  },
  {
    prompt: '把 √72-√8 化为最简根式，保持精确值。',
    commands: ['ans=Simplify(sqrt(72)-sqrt(8))'], exact: /^4\s*(?:sqrt\(2\)|√2|√\(2\))$/,
  },
  {
    prompt: '求函数 x³-2x+7 在 x=-3/2 处的精确函数值。',
    commands: ['ans=Substitute(x^3-2*x+7,x,-3/2)'], exact: /^53\s*\/\s*8$/,
  },
  {
    prompt: '求从 0 到 1 的定积分，函数为 x²(1-x)³，保留最简分数。',
    commands: ['ans=Integral(x^2*(1-x)^3,x,0,1)'], exact: /^1\s*\/\s*60$/,
  },
].map(item => ({ ...item, prompt: item.prompt + '将结果保存为 ans。', exactName: 'ans' }))

export const holdout = Object.entries({ geometry, '3d': space, graphing, probability, scientific, cas })
  .flatMap(([mode, items]) => items.map((item, i) => ({
    id: mode + '-' + String(i + 1).padStart(2, '0'), mode, ...item,
  })))
