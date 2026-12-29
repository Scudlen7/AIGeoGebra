// V2 was written after the candidate was frozen. Keep the prompts and checks together.
const geometry = [
  {
    prompt: '三个站点 A(-4,0)、B(4,0)、C(0,8) 到中继站 O 距离相同。标出站点和 O，画覆盖三站的圆 c，测量半径 r 以及 O 到 AB 中点 M 的距离 h。',
    commands: ['A=(-4,0)', 'B=(4,0)', 'C=(0,8)', 'c=Circle(A,B,C)', 'O=Center(c)', 'M=Midpoint(A,B)', 'r=Radius(c)', 'h=Distance(O,M)'],
    points: { A: [-4,0], B: [4,0], C: [0,8], O: [0,3], M: [0,0] }, types: { c: 'circle' },
    values: { r: 5, h: 3 }, probes: { 'Radius(c)': 5, 'Distance(O,Center(c))': 0 },
  },
  {
    prompt: '从 P(5,0) 向圆 c（圆心 O 为原点，半径 3）引两条切线。上切点 T 对应直线 u，下切点 S 对应直线 v。标出两切点并求 PT 的长度 len。',
    commands: ['O=(0,0)', 'P=(5,0)', 'c=Circle(O,3)', 'T=(9/5,12/5)', 'S=(9/5,-12/5)', 'u=Line(P,T)', 'v=Line(P,S)', 'len=Distance(P,T)'],
    points: { O: [0,0], P: [5,0], T: [9/5,12/5], S: [9/5,-12/5] }, types: { c: 'circle', u: 'line', v: 'line' },
    values: { len: 4 }, probes: { 'Radius(c)': 3, 'Distance(O,Center(c))': 0, 'Distance(P,u)': 0, 'Distance(P,v)': 0, 'Distance(T,u)': 0, 'Distance(S,v)': 0 },
  },
  {
    prompt: '在以 O(0,0) 为圆心、半径为 5 的圆 c 内，过 P(3,0) 画水平弦 s 和竖直弦 t。端点按左、右、上、下命名 A、B、C、D，把 PA·PB 与 PC·PD 的长度乘积分别记作 m、n。',
    commands: ['O=(0,0)', 'P=(3,0)', 'c=Circle(O,5)', 'A=(-5,0)', 'B=(5,0)', 'C=(3,4)', 'D=(3,-4)', 's=Segment(A,B)', 't=Segment(C,D)', 'm=Distance(P,A)*Distance(P,B)', 'n=Distance(P,C)*Distance(P,D)'],
    points: { O: [0,0], P: [3,0], A: [-5,0], B: [5,0], C: [3,4], D: [3,-4] }, types: { c: 'circle', s: 'segment', t: 'segment' },
    values: { s: 10, t: 8, m: 16, n: 16 }, probes: { 'Radius(c)': 5, 'Distance(O,Center(c))': 0, 'Distance(A,s)': 0, 'Distance(B,s)': 0, 'Distance(C,t)': 0, 'Distance(D,t)': 0 },
  },
  {
    prompt: '正方形的一条对角线端点是 A(-3,-2)、C(5,4)。补出另两个顶点，较低的是 B，较高的是 D，画正方形 sq 并求边长 len。',
    commands: ['A=(-3,-2)', 'C=(5,4)', 'B=(4,-3)', 'D=(-2,5)', 'sq=Polygon(A,B,C,D)', 'len=Distance(A,B)'],
    points: { A: [-3,-2], B: [4,-3], C: [5,4], D: [-2,5] }, types: { sq: 'quadrilateral' }, values: { sq: 50, len: Math.sqrt(50) },
  },
  {
    prompt: '依次连接 A(-3,0)、B(4,-2)、C(5,4)、D(-1,6) 画四边形 quad。将 AB、BC、CD、DA 的中点 E、F、G、H 连成四边形 mid，计算 mid 与 quad 的面积之比 k。',
    commands: ['A=(-3,0)', 'B=(4,-2)', 'C=(5,4)', 'D=(-1,6)', 'quad=Polygon(A,B,C,D)', 'E=Midpoint(A,B)', 'F=Midpoint(B,C)', 'G=Midpoint(C,D)', 'H=Midpoint(D,A)', 'mid=Polygon(E,F,G,H)', 'k=Area(mid)/Area(quad)'],
    points: { A: [-3,0], B: [4,-2], C: [5,4], D: [-1,6], E: [0.5,-1], F: [4.5,1], G: [2,5], H: [-2,3] },
    types: { quad: 'quadrilateral', mid: 'quadrilateral' }, values: { quad: 42, mid: 21, k: 0.5 },
  },
  {
    prompt: '从 A(1,3) 到 x 轴上的 T 再到 B(7,6)，要求总路程最短。画出 A 关于 x 轴的像 U，找到 T，用线段 s、t 分别表示 AT、TB，算出最短路程 len。',
    commands: ['A=(1,3)', 'B=(7,6)', 'U=Reflect(A,xAxis)', 'T=Intersect(Line(U,B),xAxis)', 's=Segment(A,T)', 't=Segment(T,B)', 'len=s+t'],
    points: { A: [1,3], B: [7,6], U: [1,-3], T: [3,0] }, types: { s: 'segment', t: 'segment' },
    values: { s: Math.sqrt(13), t: 2*Math.sqrt(13), len: 3*Math.sqrt(13) }, probes: { 'Distance(T,s)': 0, 'Distance(T,t)': 0 },
  },
  {
    prompt: '设计蜂巢单元。用 A(0,0)、B(2,0) 作底边，向上作正六边形 hex，标出中心 O 和外接圆 c，求该六边形的面积 area。',
    commands: ['A=(0,0)', 'B=(2,0)', 'hex=Polygon(A,B,6)', 'O=Centroid(hex)', 'c=Circle(O,A)', 'area=Area(hex)'],
    points: { A: [0,0], B: [2,0], O: [1,Math.sqrt(3)] }, types: { hex: 'polygon', c: 'circle' },
    values: { hex: 6*Math.sqrt(3), area: 6*Math.sqrt(3) }, probes: { 'Radius(c)': 2, 'Distance(O,Center(c))': 0, 'Perimeter(hex)': 12 },
  },
  {
    prompt: '将 P(5,1) 绕 O(1,1) 旋转半周得到 Q，再将 Q 沿直线 l（y=x）反射得到 R。标出 P、O、Q、R 和 l，连接 PR 得线段 s。',
    commands: ['P=(5,1)', 'O=(1,1)', 'Q=Rotate(P,180°,O)', 'l:y=x', 'R=Reflect(Q,l)', 's=Segment(P,R)'],
    points: { P: [5,1], O: [1,1], Q: [-3,1], R: [1,-3] }, types: { l: 'line', s: 'segment' },
    values: { s: Math.sqrt(32) }, probes: { 'Distance(O,l)': 0, 'Distance((0,0),l)': 0, 'Distance(P,s)': 0, 'Distance(R,s)': 0 },
  },
  {
    prompt: '画半径不同的两个圆 c 和 u，圆心分别为 A(0,0)、B(7,0)，半径分别为 5、√18。作两圆的根轴 l，标出 l 与 AB 的交点 M，量出 AM 的长度 d。',
    commands: ['A=(0,0)', 'B=(7,0)', 'c=Circle(A,5)', 'u=Circle(B,sqrt(18))', 'l=Line(Intersect(c,u,1),Intersect(c,u,2))', 'M=Intersect(l,Line(A,B))', 'd=Distance(A,M)'],
    points: { A: [0,0], B: [7,0], M: [4,0] }, types: { c: 'circle', u: 'circle', l: 'line' },
    values: { d: 4 }, probes: { 'Radius(c)': 5, 'Radius(u)': Math.sqrt(18), 'Distance(A,Center(c))': 0, 'Distance(B,Center(u))': 0, 'Distance((4,3),l)': 0, 'Distance(M,l)': 0 },
  },
  {
    prompt: '在平面上标出 A(0,0)、B(6,0)。所有满足 PA=2PB 的点 P 构成一个圆 c。直接作出该圆，标出圆心 O 和它与 x 轴的左、右交点 L、R，求半径 r。',
    commands: ['A=(0,0)', 'B=(6,0)', 'O=(8,0)', 'c=Circle(O,4)', 'L=(4,0)', 'R=(12,0)', 'r=Radius(c)'],
    points: { A: [0,0], B: [6,0], O: [8,0], L: [4,0], R: [12,0] }, types: { c: 'circle' },
    values: { r: 4 }, probes: { 'Radius(c)': 4, 'Distance(O,Center(c))': 0 },
  },
  {
    prompt: '在三角形 tri 中，A(-4,0)、B(4,0)、C(2,6)。标出外心 O、垂心 H 和重心 G，画欧拉线 l，并测量 HG 与 GO 的长度比 k。',
    commands: ['A=(-4,0)', 'B=(4,0)', 'C=(2,6)', 'tri=Polygon(A,B,C)', 'O=Center(Circle(A,B,C))', 'H=Intersect(PerpendicularLine(C,Line(A,B)),PerpendicularLine(A,Line(B,C)))', 'G=Centroid(tri)', 'l=Line(O,H)', 'k=Distance(H,G)/Distance(G,O)'],
    points: { A: [-4,0], B: [4,0], C: [2,6], O: [0,2], H: [2,2], G: [2/3,2] }, types: { tri: 'triangle', l: 'line' },
    values: { tri: 24, k: 2 }, probes: { 'Distance(O,l)': 0, 'Distance(H,l)': 0 },
  },
  {
    prompt: '在两堵互相垂直的墙（坐标轴）之间放下长 10 的梯子。梯脚 A 在 x 轴正半轴，梯顶 B 在 y 轴正半轴且高为 8。画梯子 s、标其中点 M，作出以原点 O 为中心、经过 M 的圆 c，求其半径 r。',
    commands: ['O=(0,0)', 'B=(0,8)', 'A=(sqrt(10^2-8^2),0)', 's=Segment(A,B)', 'M=Midpoint(A,B)', 'c=Circle(O,M)', 'r=Radius(c)'],
    points: { A: [6,0], B: [0,8], O: [0,0], M: [3,4] }, types: { s: 'segment', c: 'circle' },
    values: { s: 10, r: 5 }, probes: { 'Distance(A,s)': 0, 'Distance(B,s)': 0, 'Radius(c)': 5, 'Distance(O,Center(c))': 0 },
  },
  {
    prompt: '画半径为 10、圆心为 A(-2,-1) 的圆 c。圆 u 以 B(1,3) 为圆心且与 c 内切，画出 u 和切点 T，求 u 的半径 r。',
    commands: ['A=(-2,-1)', 'B=(1,3)', 'c=Circle(A,10)', 'r=10-Distance(A,B)', 'u=Circle(B,r)', 'T=A+2*(B-A)'],
    points: { A: [-2,-1], B: [1,3], T: [4,7] }, types: { c: 'circle', u: 'circle' }, values: { r: 5 },
    probes: { 'Radius(c)': 10, 'Radius(u)': 5, 'Distance(A,Center(c))': 0, 'Distance(B,Center(u))': 0 },
  },
  {
    prompt: '在直线 l 上取 A(-1,1)、B(5,4)。标出内分点 P 和 B 外侧的外分点 Q，使 AP:PB=AQ:QB=2:1。画出 l 并求 PQ 的长 len。',
    commands: ['A=(-1,1)', 'B=(5,4)', 'l=Line(A,B)', 'P=A+(2/3)*(B-A)', 'Q=A+2*(B-A)', 'len=Distance(P,Q)'],
    points: { A: [-1,1], B: [5,4], P: [3,3], Q: [11,7] }, types: { l: 'line' },
    values: { len: 4*Math.sqrt(5) }, probes: { 'Distance(A,l)': 0, 'Distance(B,l)': 0 },
  },
  {
    prompt: '菱形的左右顶点为 A(-5,1)、C(7,1)，每边长 10。求出上顶点 B、下顶点 D，画菱形 rh 及另一条对角线 s=BD，量出菱形面积 area。',
    commands: ['A=(-5,1)', 'C=(7,1)', 'B=(1,9)', 'D=(1,-7)', 'rh=Polygon(A,B,C,D)', 's=Segment(B,D)', 'area=Area(rh)'],
    points: { A: [-5,1], C: [7,1], B: [1,9], D: [1,-7] }, types: { rh: 'quadrilateral', s: 'segment' },
    values: { rh: 96, s: 16, area: 96 }, probes: { 'Distance(B,s)': 0, 'Distance(D,s)': 0, 'Perimeter(rh)': 40 },
  },
  {
    prompt: '画梯形 trap，A(-6,0)、B(6,0)、C(3,6)、D(-3,6)。作两条对角线段 u=AC、v=BD 和交点 P。求三角形 ABP 与 CDP 的面积比 k。',
    commands: ['A=(-6,0)', 'B=(6,0)', 'C=(3,6)', 'D=(-3,6)', 'trap=Polygon(A,B,C,D)', 'u=Segment(A,C)', 'v=Segment(B,D)', 'P=Intersect(u,v)', 'k=Area(A,B,P)/Area(C,D,P)'],
    points: { A: [-6,0], B: [6,0], C: [3,6], D: [-3,6], P: [0,4] }, types: { trap: 'quadrilateral', u: 'segment', v: 'segment' },
    values: { trap: 54, u: Math.sqrt(117), v: Math.sqrt(117), k: 4 }, probes: { 'Distance(A,u)': 0, 'Distance(C,u)': 0, 'Distance(B,v)': 0, 'Distance(D,v)': 0 },
  },
  {
    prompt: '直线 u 的方程是 3x+4y=20，直线 v 经过 P(-1,2) 且平行于 u。画两直线与 P，标出它们各自与 y 轴的交点 U、V，计算两平行线的间距 d。',
    commands: ['u:3*x+4*y=20', 'P=(-1,2)', 'v=Line(P,u)', 'U=Intersect(u,yAxis)', 'V=Intersect(v,yAxis)', 'd=Distance(P,u)'],
    points: { P: [-1,2], U: [0,5], V: [0,1.25] }, types: { u: 'line', v: 'line' },
    values: { d: 3 }, probes: { 'Distance(U,u)': 0, 'Distance((4,2),u)': 0, 'Distance(V,v)': 0, 'Distance(P,v)': 0 },
  },
  {
    prompt: '作椭圆 c，焦点 F(-3,0)、G(3,0)，经过 P(0,4)。标出长轴右端点 R、左端点 L，计算焦距与长轴长之比 k。',
    commands: ['F=(-3,0)', 'G=(3,0)', 'P=(0,4)', 'c=Ellipse(F,G,P)', 'R=(5,0)', 'L=(-5,0)', 'k=Distance(F,G)/Distance(L,R)'],
    points: { F: [-3,0], G: [3,0], P: [0,4], R: [5,0], L: [-5,0] }, types: { c: 'ellipse' },
    values: { k: 0.6 }, probes: { 'Distance(P,c)': 0, 'Distance(R,c)': 0, 'Distance(L,c)': 0, 'Distance((3,3.2),c)': 0, 'Distance((0,-4),c)': 0 },
  },
  {
    prompt: '作三角形 tri，顶点 A(0,0)、B(9,0)、C(3,6)。以 B 为中心放大到原来的 4/3 倍，A、C 的像分别记为 U、V。画像三角形 img，测量 img 与 tri 的面积比 k。',
    commands: ['A=(0,0)', 'B=(9,0)', 'C=(3,6)', 'tri=Polygon(A,B,C)', 'U=B+(4/3)*(A-B)', 'V=B+(4/3)*(C-B)', 'img=Polygon(U,B,V)', 'k=Area(img)/Area(tri)'],
    points: { A: [0,0], B: [9,0], C: [3,6], U: [-3,0], V: [1,8] }, types: { tri: 'triangle', img: 'triangle' }, values: { tri: 27, img: 48, k: 16/9 },
  },
  {
    prompt: '作抛物线 p，焦点 F(0,2)，准线 l 为 y=-2。标出顶点 V、抛物线上横坐标为 4 的点 P 和 P 在准线上的垂足 H，分别测出 PF、PH 的长度 m 和 n。',
    commands: ['F=(0,2)', 'l:y=-2', 'p=Parabola(F,l)', 'V=(0,0)', 'P=(4,2)', 'H=(4,-2)', 'm=Distance(P,F)', 'n=Distance(P,H)'],
    points: { F: [0,2], V: [0,0], P: [4,2], H: [4,-2] }, types: { l: 'line', p: 'parabola' },
    values: { m: 4, n: 4 }, probes: { 'Distance(H,l)': 0, 'Distance((0,-2),l)': 0, 'Distance(V,p)': 0, 'Distance(P,p)': 0, 'Distance((-8,8),p)': 0, 'Distance((-4,2),p)': 0, 'Distance((2,0.5),p)': 0 },
  },
]

const space = [
  {
    prompt: '在空间中画平面 p（x+y=4）与平面 q（z=3），画出两平面的交线 l。标出 l 在 y=0 和 x=0 处的点 U、V，求 UV 的长 len。',
    commands: ['A=(4,0,0)', 'B=(0,4,0)', 'C=(4,0,5)', 'D=(0,0,3)', 'E=(5,0,3)', 'F=(0,5,3)', 'p=Plane(A,B,C)', 'q=Plane(D,E,F)', 'l=Intersect(p,q)', 'U=(4,0,3)', 'V=(0,4,3)', 'len=Distance(U,V)'],
    points: { U: [4,0,3], V: [0,4,3] }, types: { p: 'plane', q: 'plane', l: 'line' }, values: { len: 4*Math.SQRT2 },
    probes: { 'Distance(U,l)': 0, 'Distance(V,l)': 0, 'Distance(U,p)': 0, 'Distance(V,p)': 0, 'Distance((4,0,0),p)': 0, 'Distance(U,q)': 0, 'Distance(V,q)': 0, 'Distance((0,0,3),q)': 0 },
  },
  {
    prompt: '直线 l 经过 A(0,0,0)、B(4,0,0)，直线 m 经过 C(1,-2,3)、D(1,2,3)。画这两条异面直线及公垂线段 s，标出 l 上垂足 P 和 m 上垂足 Q，求间距 d。',
    commands: ['A=(0,0,0)', 'B=(4,0,0)', 'C=(1,-2,3)', 'D=(1,2,3)', 'l=Line(A,B)', 'm=Line(C,D)', 'P=(1,0,0)', 'Q=(1,0,3)', 's=Segment(P,Q)', 'd=Distance(P,Q)'],
    points: { A: [0,0,0], B: [4,0,0], C: [1,-2,3], D: [1,2,3], P: [1,0,0], Q: [1,0,3] },
    types: { l: 'line', m: 'line', s: 'segment' }, values: { s: 3, d: 3 },
    probes: { 'Distance(A,l)': 0, 'Distance(B,l)': 0, 'Distance(C,m)': 0, 'Distance(D,m)': 0, 'Distance(P,s)': 0, 'Distance(Q,s)': 0 },
  },
  {
    prompt: '镜面 pl 通过 A(2,0,0)、B(0,2,0)、C(2,0,3)。画出此平面和点 P(4,2,5)，标出镜像点 Q 和 PQ 穿过镜面的点 H，量出两点 P、Q 的距离 d。',
    commands: ['A=(2,0,0)', 'B=(0,2,0)', 'C=(2,0,3)', 'pl=Plane(A,B,C)', 'P=(4,2,5)', 'H=Intersect(PerpendicularLine(P,pl),pl)', 'Q=(0,-2,5)', 'd=Distance(P,Q)'],
    points: { A: [2,0,0], B: [0,2,0], C: [2,0,3], P: [4,2,5], Q: [0,-2,5], H: [2,0,5] }, types: { pl: 'plane' },
    values: { d: 4*Math.SQRT2 }, probes: { 'Distance(A,pl)': 0, 'Distance(B,pl)': 0, 'Distance(C,pl)': 0, 'Distance(H,pl)': 0 },
  },
  {
    prompt: '球 sph 的球心 O(1,-1,0)，半径 5。一束光沿 A(-5,2,0)、B(7,2,0) 决定的直线 l 从 A 指向 B。作球和直线，按入射、出射次序标 L、R，计算球内路程 len。',
    commands: ['O=(1,-1,0)', 'sph=Sphere(O,5)', 'A=(-5,2,0)', 'B=(7,2,0)', 'l=Line(A,B)', 'L=(-3,2,0)', 'R=(5,2,0)', 'len=Distance(L,R)'],
    points: { O: [1,-1,0], A: [-5,2,0], B: [7,2,0], L: [-3,2,0], R: [5,2,0] }, types: { sph: 'sphere', l: 'line' },
    values: { len: 8 }, probes: { 'Distance(O,Center(sph))': 0, 'Radius(sph)': 5, 'Distance(A,l)': 0, 'Distance(B,l)': 0 },
  },
  {
    prompt: '画球 sph，球心在 O(0,0,-2)，半径为 5。用平面 pl（z=1）截球，画出截面圆 c 并标出圆心 H。量出球心到截面的距离 h 和截面圆周上一点 R(4,0,1) 到 H 的距离 r。',
    commands: ['O=(0,0,-2)', 'sph=Sphere(O,5)', 'H=(0,0,1)', 'R=(4,0,1)', 'A=(0,4,1)', 'pl=Plane(H,R,A)', 'c=Intersect(pl,sph)', 'h=Distance(O,H)', 'r=Distance(H,R)'],
    points: { O: [0,0,-2], H: [0,0,1], R: [4,0,1] }, types: { sph: 'sphere', pl: 'plane', c: 'circle' },
    values: { h: 3, r: 4 }, probes: { 'Distance(O,Center(sph))': 0, 'Radius(sph)': 5, 'Distance(H,Center(c))': 0, 'Radius(c)': 4, 'Distance(H,pl)': 0, 'Distance(R,pl)': 0, 'Distance((0,4,1),pl)': 0, 'Distance(R,c)': 0, 'Distance((0,4,1),c)': 0 },
  },
  {
    prompt: '球 sph 以 O(1,2,1) 为球心且经过 T(3,4,2)。画球和过 T 的切平面 pl，标出 pl 与 z 轴的交点 Z，求球心到 pl 的距离 h。',
    commands: ['O=(1,2,1)', 'T=(3,4,2)', 'sph=Sphere(O,T)', 'pl=PerpendicularPlane(T,Line(O,T))', 'Z=Intersect(zAxis,pl)', 'h=Distance(O,pl)'],
    points: { O: [1,2,1], T: [3,4,2], Z: [0,0,16] }, types: { sph: 'sphere', pl: 'plane' },
    values: { h: 3 }, probes: { 'Radius(sph)': 3, 'Distance(O,Center(sph))': 0, 'Distance(T,pl)': 0, 'Distance(Z,pl)': 0, 'Distance((8,0,0),pl)': 0 },
  },
  {
    prompt: '比较两个容器。圆柱 cyl 的两底圆心为 A(-3,0,0)、B(-3,0,6)，圆锥 con 底心为 C(3,0,0)，顶点 D(3,0,8)。两底半径都是 2。画出两个立体，量出体积 vc、vk 和商 k=vc/vk。',
    commands: ['A=(-3,0,0)', 'B=(-3,0,6)', 'C=(3,0,0)', 'D=(3,0,8)', 'cyl=Cylinder(A,B,2)', 'con=Cone(C,D,2)', 'vc=Volume(cyl)', 'vk=Volume(con)', 'k=vc/vk'],
    points: { A: [-3,0,0], B: [-3,0,6], C: [3,0,0], D: [3,0,8] }, types: { cyl: 'cylinder', con: 'cone' },
    values: { vc: 24*Math.PI, vk: 32*Math.PI/3, k: 9/4 }, probes: { 'Volume(cyl)': 24*Math.PI, 'Volume(con)': 32*Math.PI/3 },
  },
  {
    prompt: '三棱锥 big 的底面 A(0,0,0)、B(8,0,0)、C(0,6,0)，顶点 T(2,2,9)。取 TA、TB、TC 中点 M、N、P，作顶端小三棱锥 small。画出两个棱锥并计算各自体积 v、w 和商 k=w/v。',
    commands: ['A=(0,0,0)', 'B=(8,0,0)', 'C=(0,6,0)', 'T=(2,2,9)', 'big=Pyramid(A,B,C,T)', 'M=Midpoint(T,A)', 'N=Midpoint(T,B)', 'P=Midpoint(T,C)', 'small=Pyramid(M,N,P,T)', 'v=Volume(big)', 'w=Volume(small)', 'k=w/v'],
    points: { A: [0,0,0], B: [8,0,0], C: [0,6,0], T: [2,2,9], M: [1,1,4.5], N: [5,1,4.5], P: [1,4,4.5] },
    types: { big: 'pyramid', small: 'pyramid' }, values: { big: 72, small: 9, v: 72, w: 9, k: 1/8 },
  },
  {
    prompt: '空心圆管两底面圆心是 A(-1,0,1)、B(2,4,13)，外半径 3、内半径 1。用同轴圆柱 outer 和 inner 展示外壁和空腔，求轴长 h 与管壁材料的体积 vol。',
    commands: ['A=(-1,0,1)', 'B=(2,4,13)', 'outer=Cylinder(A,B,3)', 'inner=Cylinder(A,B,1)', 'h=Distance(A,B)', 'vo=Volume(outer)', 'vi=Volume(inner)', 'vol=vo-vi'],
    points: { A: [-1,0,1], B: [2,4,13] }, types: { outer: 'cylinder', inner: 'cylinder' },
    values: { h: 13, vol: 104*Math.PI }, probes: { 'Volume(outer)': 117*Math.PI, 'Volume(inner)': 13*Math.PI },
  },
  {
    prompt: '作底面连续三个顶点为 A(0,0,0)、B(4,0,0)、C(4,4,0) 的正方体 box，向正 z 方向延伸。标出顶点 U(4,0,4)、V(0,4,4)，作截面三角形 cut=CUV，求截面面积 area。',
    commands: ['A=(0,0,0)', 'B=(4,0,0)', 'C=(4,4,0)', 'box=Cube(A,B,C)', 'U=(4,0,4)', 'V=(0,4,4)', 'cut=Polygon(C,U,V)', 'area=Area(cut)'],
    points: { A: [0,0,0], B: [4,0,0], C: [4,4,0], U: [4,0,4], V: [0,4,4] }, types: { box: 'cube', cut: 'triangle' },
    values: { box: 64, cut: 8*Math.sqrt(3), area: 8*Math.sqrt(3) }, probes: { 'Perimeter(cut)': 12*Math.SQRT2 },
  },
  {
    prompt: '用三个连续顶点 A(1,0,1)、B(3,1,1)、C(3,4,5) 确定空间平行四边形 quad。补全顶点 D，画出 quad、标出对角线交点 M，量出面积 area。',
    commands: ['A=(1,0,1)', 'B=(3,1,1)', 'C=(3,4,5)', 'D=(1,3,5)', 'quad=Polygon(A,B,C,D)', 'M=Midpoint(A,C)', 'area=Area(quad)'],
    points: { A: [1,0,1], B: [3,1,1], C: [3,4,5], D: [1,3,5], M: [2,2,3] }, types: { quad: 'quadrilateral' },
    values: { quad: Math.sqrt(116), area: Math.sqrt(116) }, probes: { 'Perimeter(quad)': 2*Math.sqrt(5)+10 },
  },
  {
    prompt: '一块均匀三角形薄板 tri 的顶点是 A(1,1,1)、B(7,1,1)、C(1,4,7)。画薄板及从 A、B 出发的中线段 u、v，标出重心 G，测量 AG 的长度 len。',
    commands: ['A=(1,1,1)', 'B=(7,1,1)', 'C=(1,4,7)', 'tri=Polygon(A,B,C)', 'u=Segment(A,Midpoint(B,C))', 'v=Segment(B,Midpoint(A,C))', 'G=Intersect(u,v)', 'len=Distance(A,G)'],
    points: { A: [1,1,1], B: [7,1,1], C: [1,4,7], G: [3,2,3] }, types: { tri: 'triangle', u: 'segment', v: 'segment' },
    values: { tri: 9*Math.sqrt(5), u: 4.5, v: Math.sqrt(47.25), len: 3 }, probes: { 'Distance(A,u)': 0, 'Distance(B,v)': 0, 'Distance(G,u)': 0, 'Distance(G,v)': 0 },
  },
  {
    prompt: '画四面体 pyr，以 A(1,1,1)、B(-1,-1,1)、C(-1,1,-1) 为底，D(1,-1,-1) 为顶。作其外接球 sph，标出球心 O，求球半径 r 及四面体体积 vol。',
    commands: ['A=(1,1,1)', 'B=(-1,-1,1)', 'C=(-1,1,-1)', 'D=(1,-1,-1)', 'pyr=Pyramid(A,B,C,D)', 'O=(0,0,0)', 'sph=Sphere(O,A)', 'r=Distance(O,A)', 'vol=Volume(pyr)'],
    points: { A: [1,1,1], B: [-1,-1,1], C: [-1,1,-1], D: [1,-1,-1], O: [0,0,0] }, types: { pyr: ['pyramid','tetrahedron'], sph: 'sphere' },
    values: { pyr: 8/3, r: Math.sqrt(3), vol: 8/3 }, probes: { 'Radius(sph)': Math.sqrt(3), 'Distance(O,Center(sph))': 0 },
  },
  {
    prompt: '一个长方体底面的顶点 A(0,0,0)、B(3,0,0)、C(3,4,0)、D(0,4,0) 依次排列，A 的对应顶点是 T(0,0,12)。作该棱柱 box，连接 C 和 T 得体对角线 s，求长度 len 和体积 vol。',
    commands: ['A=(0,0,0)', 'B=(3,0,0)', 'C=(3,4,0)', 'D=(0,4,0)', 'T=(0,0,12)', 'box=Prism(A,B,C,D,T)', 's=Segment(C,T)', 'len=Distance(C,T)', 'vol=Volume(box)'],
    points: { A: [0,0,0], B: [3,0,0], C: [3,4,0], D: [0,4,0], T: [0,0,12] }, types: { box: 'prism', s: 'segment' },
    values: { box: 144, s: 13, len: 13, vol: 144 }, probes: { 'Distance(C,s)': 0, 'Distance(T,s)': 0 },
  },
  {
    prompt: '作抛物面 f(x,y)=x²+y²。在曲面上标出横纵坐标为 (1,2) 的点 P，作 P 处的切平面 pl，标出切平面与 z 轴的交点 Z。',
    commands: ['f(x,y)=x^2+y^2', 'P=(1,2,5)', 'Z=(0,0,-5)', 'A=(1,0,-3)', 'pl=Plane(P,Z,A)'],
    points: { P: [1,2,5], Z: [0,0,-5] }, types: { f: 'multivariablefunction', pl: 'plane' },
    probes: { 'f(0,0)': 0, 'f(1,2)': 5, 'f(-2,3)': 13, 'f(0,-3)': 9, 'Distance(P,pl)': 0, 'Distance(Z,pl)': 0, 'Distance((1,0,-3),pl)': 0 },
  },
  {
    prompt: '画曲面 f(x,y)=xy 与平面 pl（x=2）。画出它们的交线 l，标出 l 在 z=0 及 z=4 处的点 A、B，并测量 AB 的长 d。',
    commands: ['f(x,y)=x*y', 'A=(2,0,0)', 'B=(2,2,4)', 'C=(2,1,0)', 'pl=Plane(A,B,C)', 'l=Line(A,B)', 'd=Distance(A,B)'],
    points: { A: [2,0,0], B: [2,2,4] }, types: { f: 'multivariablefunction', pl: 'plane', l: 'line' },
    values: { d: Math.sqrt(20) }, probes: { 'f(1,0)': 0, 'f(2,2)': 4, 'f(-2,3)': -6, 'f(1,-2)': -2, 'Distance(A,pl)': 0, 'Distance(B,pl)': 0, 'Distance((2,1,0),pl)': 0, 'Distance(A,l)': 0, 'Distance(B,l)': 0 },
  },
]

const graphing = [
  {
    prompt: '画 f(x)=|x²-4| 和水平线 g(x)=3，将所有交点按横坐标从小到大标为 A、B、C、D。',
    commands: ['f(x)=abs(x^2-4)', 'g(x)=3', 'A=(-sqrt(7),3)', 'B=(-1,3)', 'C=(1,3)', 'D=(sqrt(7),3)'],
    functions: { f: { '-3': 5, '-2': 0, '-0.5': 3.75, 0: 4, 1: 3, 3: 5 }, g: { '-2': 3, 0: 3, 4: 3 } },
    points: { A: [-Math.sqrt(7),3], B: [-1,3], C: [1,3], D: [Math.sqrt(7),3] },
  },
  {
    prompt: '小球离地高度（米）随时间 x（秒）满足 f(x)=(-x²+10x+11)/5。画出函数，标出发射点 A（x=0）、最高点 H 和发射后落地点 B，并把飞行时长记作 t。',
    commands: ['f(x)=(-x^2+10*x+11)/5', 'A=(0,f(0))', 'H=(5,f(5))', 'B=(11,0)', 't=x(B)'],
    functions: { f: { 0: 2.2, 1: 4, 5: 7.2, 8: 5.4, 11: 0 } }, points: { A: [0,2.2], H: [5,7.2], B: [11,0] }, values: { t: 11 },
  },
  {
    prompt: '行程 x 公里有两种计价 f(x)=6+1.5x、g(x)=2.25x。画两种费用及较便宜方案的费用函数 h，标出价格相同的点 P，求 h(5) 和 h(12)，记为 a、b。',
    commands: ['f(x)=6+1.5*x', 'g(x)=2.25*x', 'h(x)=If(x<8,g(x),f(x))', 'P=(8,18)', 'a=h(5)', 'b=h(12)'],
    functions: { f: { 0: 6, 8: 18, 12: 24 }, g: { 0: 0, 4: 9, 8: 18 }, h: { 0: 0, 4: 9, 8: 18, 10: 21, 20: 36 } },
    points: { P: [8,18] }, values: { a: 11.25, b: 24 },
  },
  {
    prompt: '以弧度为单位画 f(x)=sin x 和 g(x)=√3 cos x。标出两条曲线在 [0,2π] 上的全部交点，按从左到右命名 A、B。',
    commands: ['f(x)=sin(x)', 'g(x)=sqrt(3)*cos(x)', 'A=(pi/3,f(pi/3))', 'B=(4*pi/3,f(4*pi/3))'],
    functions: { f: { 0: 0, 1: Math.sin(1), 2: Math.sin(2), 5: Math.sin(5) }, g: { 0: Math.sqrt(3), 1: Math.sqrt(3)*Math.cos(1), 4: Math.sqrt(3)*Math.cos(4) } },
    points: { A: [Math.PI/3,Math.sqrt(3)/2], B: [4*Math.PI/3,-Math.sqrt(3)/2] },
  },
  {
    prompt: '将 f(x)=x³-2x²-3x+5 分解成偶函数 g 与奇函数 h 的和。同时绘制 f、g、h，把 g(2)、h(2) 分别记成 a、b。',
    commands: ['f(x)=x^3-2*x^2-3*x+5', 'g(x)=(f(x)+f(-x))/2', 'h(x)=(f(x)-f(-x))/2', 'a=g(2)', 'b=h(2)'],
    functions: { f: { '-2': -5, '-1': 5, 0: 5, 1: 1, 2: -1 }, g: { '-2': -3, 0: 5, 1: 3, 3: -13 }, h: { '-3': -18, '-1': 2, 0: 0, 1: -2, 2: 2 } }, values: { a: -3, b: 2 },
  },
  {
    prompt: '在 f(x)=x³-2x+1 上取横坐标为 2 的点 P。画出曲线和它在 P 处的法线 g(x)，标出法线与 y 轴的交点 Q。',
    commands: ['f(x)=x^3-2*x+1', 'P=(2,f(2))', 'g(x)=-(x-2)/10+5', 'Q=(0,g(0))'],
    functions: { f: { '-2': -3, 0: 1, 1: 0, 2: 5, 3: 22 }, g: { '-3': 5.5, 0: 5.2, 2: 5, 12: 4 } }, points: { P: [2,5], Q: [0,5.2] },
  },
  {
    prompt: '画 f(x)=x²-3，演示两步牛顿迭代。从 x=2 开始，画第一条切线 g，标出它与 x 轴的交点 A。再以 A 的横坐标作第二条切线 h，标出它与 x 轴的交点 B。两条切线都保留为函数。',
    commands: ['f(x)=x^2-3', 'g(x)=4*x-7', 'A=(7/4,0)', 'h(x)=(7/2)*x-97/16', 'B=(97/56,0)'],
    functions: { f: { '-1': -2, 0: -3, 2: 1, 3: 6 }, g: { 0: -7, 1: -3, 2: 1 }, h: { 0: -97/16, 1: -41/16, 2: 15/16 } },
    points: { A: [7/4,0], B: [97/56,0] },
  },
  {
    prompt: '画增长曲线 f(x)=8/(1+3e^(-x))。标出达到上限 8 的四分之一、二分之一、四分之三时的点 A、B、C，计算 A 到 C 的横坐标差 d=x(C)-x(A)。',
    commands: ['f(x)=8/(1+3*exp(-x))', 'A=(0,2)', 'B=(ln(3),4)', 'C=(ln(9),6)', 'd=x(C)-x(A)'],
    functions: { f: { '-1': 8/(1+3*Math.E), 0: 2, 1: 8/(1+3/Math.E), 3: 8/(1+3/Math.exp(3)) } },
    points: { A: [0,2], B: [Math.log(3),4], C: [Math.log(9),6] }, values: { d: Math.log(9) },
  },
  {
    prompt: '画出距离和函数 f(x)=|x-1|+|x+3|。在图上标出取得最小值的水平部分的左右端点 A、B，以及 f(x)=8 的左右两个解对应的点 C、D。',
    commands: ['f(x)=abs(x-1)+abs(x+3)', 'A=(-3,4)', 'B=(1,4)', 'C=(-5,8)', 'D=(3,8)'],
    functions: { f: { '-6': 10, '-3': 4, '-1': 4, 0: 4, 1: 4, 2: 6, 5: 12 } }, points: { A: [-3,4], B: [1,4], C: [-5,8], D: [3,8] },
  },
  {
    prompt: '将非负半轴上的 √x 延拓成定义在全体实数上的奇函数 f 并画出。标出横坐标为 -9、0、4 的三点 A、O、B，计算 f(-4)+f(4)，保存成 s。',
    commands: ['f(x)=If(x<0,-sqrt(-x),sqrt(x))', 'A=(-9,f(-9))', 'O=(0,f(0))', 'B=(4,f(4))', 's=f(-4)+f(4)'],
    functions: { f: { '-16': -4, '-1': -1, '-0.25': -0.5, 0: 0, 0.25: 0.5, 9: 3 } }, points: { A: [-9,-3], O: [0,0], B: [4,2] }, values: { s: 0 },
  },
  {
    prompt: '绘制阻尼振动 f(x)=2e^(-x/3) cos(πx) 和正、负包络线 g(x)、h(x)。标出 f 在 x=1、2 的点 P、Q，分别说明它们在哪条包络线上。',
    commands: ['g(x)=2*exp(-x/3)', 'h(x)=-g(x)', 'f(x)=g(x)*cos(pi*x)', 'P=(1,f(1))', 'Q=(2,f(2))'],
    functions: { f: { 0: 2, 0.5: 0, 1: -2*Math.exp(-1/3), 2: 2*Math.exp(-2/3), 3: -2/Math.E }, g: { 0: 2, 1: 2*Math.exp(-1/3), 3: 2/Math.E }, h: { 0: -2, 2: -2*Math.exp(-2/3), 3: -2/Math.E } },
    points: { P: [1,-2*Math.exp(-1/3)], Q: [2,2*Math.exp(-2/3)] },
  },
  {
    prompt: '把任一实数减去不超过它的最大整数，得到小数部分函数 f。画出 f，标出横坐标为 -1.2、0、2.75 的点 A、B、C，把 f(-3.01) 存成 a。',
    commands: ['f(x)=x-floor(x)', 'A=(-1.2,f(-1.2))', 'B=(0,f(0))', 'C=(2.75,f(2.75))', 'a=f(-3.01)'],
    functions: { f: { '-3': 0, '-2.1': 0.9, '-0.1': 0.9, 0: 0, 0.2: 0.2, 1: 0, 4.65: 0.65 } }, points: { A: [-1.2,0.8], B: [0,0], C: [2.75,0.75] }, values: { a: 0.99 },
  },
  {
    prompt: '画两条抛物线 f(x)=4-x² 和 g(x)=x²+2x，标出左右交点 A、B。计算两曲线围成区域的面积并存成 s。',
    commands: ['f(x)=4-x^2', 'g(x)=x^2+2*x', 'A=(-2,0)', 'B=(1,3)', 's=Integral(f-g,-2,1)'],
    functions: { f: { '-2': 0, 0: 4, 1: 3, 3: -5 }, g: { '-3': 3, '-1': -1, 0: 0, 2: 8 } }, points: { A: [-2,0], B: [1,3] }, values: { s: 9 },
  },
  {
    prompt: '参数曲线 x=2t+1，y=3-t²，t 取任意实数。消去 t，用一个函数 f(x) 画出轨迹，标出顶点 V 及左右两个 x 轴交点 A、B。',
    commands: ['f(x)=3-((x-1)/2)^2', 'V=(1,3)', 'A=(1-2*sqrt(3),0)', 'B=(1+2*sqrt(3),0)'],
    functions: { f: { '-3': -1, 0: 2.75, 1: 3, 3: 2, 7: -6 } }, points: { V: [1,3], A: [1-2*Math.sqrt(3),0], B: [1+2*Math.sqrt(3),0] },
  },
  {
    prompt: '作指数函数 f(x)=2^x，取图像上横坐标为 0、2 的两点 A、B。用一次函数 g 表示过 A、B 的割线并画出，标中点 M，测量 x=1 时的竖直差 d=g(1)-f(1)。',
    commands: ['f(x)=2^x', 'A=(0,1)', 'B=(2,4)', 'g(x)=1+1.5*x', 'M=(A+B)/2', 'd=g(1)-f(1)'],
    functions: { f: { '-2': 0.25, 0: 1, 1: 2, 3: 8 }, g: { '-2': -2, 0: 1, 1: 2.5, 2: 4 } }, points: { A: [0,1], B: [2,4], M: [1,2.5] }, values: { d: 0.5 },
  },
  {
    prompt: '画四次函数 f(x)=(x²-1)²+2x-3。它在 x=-1 与 x=1 处有同一条切线。将两个切点按从左到右标为 A、B，求并画出这条公切线 g(x)。',
    commands: ['f(x)=(x^2-1)^2+2*x-3', 'A=(-1,f(-1))', 'B=(1,f(1))', 'g(x)=2*x-3'],
    functions: { f: { '-2': 2, '-1': -5, 0: -2, 1: -1, 2: 10, 3: 67 }, g: { '-1': -5, 0: -3, 1: -1, 3: 3 } }, points: { A: [-1,-5], B: [1,-1] },
  },
]

// Expected probabilities and quantiles were independently computed with SciPy.
const probability = [
  {
    prompt: '一个模块内有 5 个独立元件，每个正常运行的概率为 0.93。至少 4 个正常时模块可用。求一个模块可用的概率 p，以及两个相互独立的同类模块都可用的概率 q。',
    commands: ['p=1-BinomialDist(5,0.93,3,true)', 'q=p^2'], values: { p: 0.9575065728000001, q: 0.9168188369552018 },
  },
  {
    prompt: '24 人各自独立参加活动，参加概率都是 0.35。至少要预备多少份材料，才能让材料够用的概率不低于 90%？每位到场者用一份，最小整数存成 q。',
    commands: ['q=InverseBinomial(24,0.35,0.9)'], values: { q: 11 },
  },
  {
    prompt: '一箱货以 60% 的概率来自甲厂，否则来自乙厂。给定厂家，箱中各件独立，甲、乙次品率分别为 2%、7%。从此箱取 8 件发现恰有 1 件次品，求该箱来自乙厂的后验概率 q。',
    commands: ['a=BinomialDist(8,0.02,1,false)', 'b=BinomialDist(8,0.07,1,false)', 'q=0.4*b/(0.6*a+0.4*b)'], values: { q: 0.6179183410284219 },
  },
  {
    prompt: '两个独立的齐次泊松到达流每小时平均分别有 7 人和 5 人。已知某 20 分钟内合计至少来了 1 人，求这段时间总人数不超过 3 的条件概率 p。',
    commands: ['p=(Poisson(4,3,true)-Poisson(4,0,true))/(1-Poisson(4,0,true))'], values: { p: 0.42290016824554516 },
  },
  {
    prompt: '每天的申请数服从均值为 7.5 的泊松分布。若每天最多处理 q 份，要求超出处理能力的概率不超过 2.5%，求最小整数 q。',
    commands: ['q=InversePoisson(7.5,0.975)'], values: { q: 13 },
  },
  {
    prompt: '箱内有 10 个蓝球、6 个白球和 4 个红球。不放回地随机抽取 7 个，求至少抽到两个红球的概率 p。',
    commands: ['p=1-HyperGeometric(20,4,7,1,true)'], values: { p: 0.43921568627450985 },
  },
  {
    prompt: '每次试验独立，成功概率均为 0.3。第 4 次成功恰好发生在第 9 次试验的概率是多少？结果记成 p。',
    commands: ['p=Pascal(4,0.3,5,false)'], values: { p: 0.076236552 },
  },
  {
    prompt: '独立正态样本有 18 个，方差未知。构造总体均值的双侧等尾 98% 置信区间，求用到的正 t 临界值 q。',
    commands: ['q=InverseTDistribution(17,0.99)'], values: { q: 2.5669339837247174 },
  },
  {
    prompt: '变量 X 服从自由度为 8 的卡方分布。求含中间 90% 概率、两侧尾概率相等的区间，将下界和上界分别保存为 a 和 b。',
    commands: ['a=InverseChiSquared(8,0.05)', 'b=InverseChiSquared(8,0.95)'], values: { a: 2.7326367934996614, b: 15.507313055865453 },
  },
  {
    prompt: '服从 F 分布的统计量，分子自由度 4、分母自由度 15。求右尾概率恰为 1% 的临界值 q。',
    commands: ['q=InverseFDistribution(4,15,0.99)'], values: { q: 4.893209589321581 },
  },
  {
    prompt: '甲、乙的完成时间相互独立，单位为分钟，均为正态分布。甲均值 7、标准差 1.5，乙均值 9、标准差 2。求甲比乙早完成至少半分钟的概率 p。',
    commands: ['p=Normal(-2,2.5,-0.5,true)'], values: { p: 0.7257468822499265 },
  },
  {
    prompt: '某部件的寿命服从均值为 8 年的指数分布。已使用 5 年仍正常，求其总寿命超过 12 年的条件概率 p。',
    commands: ['p=1-Exponential(1/8,7,true)'], values: { p: 0.41686201967850833 },
  },
  {
    prompt: '设 X 为正值，ln X 服从均值 0.8、标准差 0.4 的正态分布。求 X 落在 1.5 与 3 之间的概率 p。',
    commands: ['p=LogNormal(0.8,0.4,3,true)-LogNormal(0.8,0.4,1.5,true)'], values: { p: 0.6103427316620698 },
  },
  {
    prompt: '设备寿命服从形状参数 2、尺度参数 1000 小时的威布尔分布。累计失效概率达到 10% 时经过了多少小时？时间记作 q。',
    commands: ['q=InverseWeibull(2,1000,0.1)'], values: { q: 324.5928459745013 },
  },
  {
    prompt: '某硬币正面概率 θ 的先验为 Beta(2,2)。给定 θ，独立投掷 10 次，得到 7 次正面。求后验中 θ 大于 0.6 的概率 p。',
    commands: ['p=1-BetaDist(9,5,0.6,true)'], values: { p: 0.6469581537279998 },
  },
  {
    prompt: '柯西分布的位置参数为 -1，尺度参数为 3。求第一、第三四分位数 a、b 及四分位距 d。',
    commands: ['a=InverseCauchy(-1,3,0.25)', 'b=InverseCauchy(-1,3,0.75)', 'd=b-a'], values: { a: -4, b: 2, d: 6 },
  },
]

const scientific = [
  {
    prompt: '三角形的边长分别是 13、14、15。用海伦公式求面积 s，再求外接圆半径 r。',
    commands: ['s=sqrt(21*8*7*6)', 'r=13*14*15/(4*s)'], values: { s: 84, r: 65/8 },
  },
  {
    prompt: '往返各走 120 公里，去时每小时 60 公里，回程每小时 40 公里。求总时间 t（小时）与全程平均速度 v（公里/小时）。',
    commands: ['t=120/60+120/40', 'v=240/t'], values: { t: 5, v: 48 },
  },
  {
    prompt: '一杯水的温度满足 T(t)=20+70e^(-0.08t)，t 以分钟计。求 12 分钟后的温度 a 和降到 30 度所需的分钟数 b。',
    commands: ['a=20+70*exp(-0.08*12)', 'b=ln(7)/0.08'], values: { a: 46.80250201825784, b: 24.323876863191416 },
  },
  {
    prompt: '活动报名人数的模型估计值从 150 开始，每小时末增加 12%。第一次达到或超过 400 是几小时后？将整小时数存为 n，模型在该时刻的未取整计数存为 a。',
    commands: ['n=ceil(ln(400/150)/ln(1.12))', 'a=150*1.12^n'], values: { n: 9, a: 415.9618136175284 },
  },
  {
    prompt: '三角形的两角为 25° 和 65°，25° 对面的边长为 6。用角度制分别求 65° 和剩余那个角所对的边长 b、c。',
    commands: ['b=6*sin(65°)/sin(25°)', 'c=6/sin(25°)'], values: { b: 12.867041523057352, c: 14.19720949891499 },
  },
  {
    prompt: '用弧度制计算 sin⁴(π/8)+cos⁴(π/8)，再求其倒数，分别保存为 a、b。',
    angleUnit: 'radian', commands: ['a=sin(pi/8)^4+cos(pi/8)^4', 'b=1/a'], values: { a: 0.75, b: 4/3 },
  },
  {
    prompt: '将 10⁻⁴ 和 10⁻⁵ 先取算术平均数，再取以 10 为底的对数并变号，最后结果保存为 a。另将两数各自的负常用对数的平均数存为 b。',
    commands: ['a=-log((10^(-4)+10^(-5))/2)', 'b=(-log(10^(-4))-log(10^(-5)))/2'], values: { a: 4.259637310505756, b: 4.5 },
  },
  {
    prompt: '有 4 枚相同的红棋、3 枚相同的蓝棋和 2 枚相同的白棋。在 9 个不同位置排成一行的总排法数记为 a，白棋必须相邻时的排法数记为 b，分别计算。',
    commands: ['a=9!/(4!*3!*2!)', 'b=8!/(4!*3!)'], values: { a: 1260, b: 280 },
  },
  {
    prompt: '计算从 k=1 到 k=50 的 1/[k(k+2)] 之和，利用裂项消去中间项，结果保存为 s。',
    commands: ['s=(1+1/2-1/51-1/52)/2'], values: { s: 0.7305806938159879 },
  },
  {
    prompt: '一笔 12000 元的款项按月利率 0.5% 计息，分 24 个月于每月末等额付清。按等额本息公式算每月付款 a 与累计利息 b，计算器中先不四舍五入。',
    commands: ['a=12000*0.005/(1-1.005^(-24))', 'b=24*a-12000'], values: { a: 531.8473230330937, b: 764.3357527942499 },
  },
  {
    prompt: '一个长度为 15 的向量从水平正方向逆时针旋转 150°。用角度制求旋转后的水平和竖直分量，分别保存为 u 和 v，保留正负号。',
    commands: ['u=15*cos(150°)', 'v=15*sin(150°)'], values: { u: -7.5*Math.sqrt(3), v: 7.5 },
  },
  {
    prompt: '给定四对数据 (1,2)、(2,0)、(4,6)、(5,8)。求皮尔逊相关系数 r 和用横坐标预测纵坐标的最小二乘回归直线斜率 k。',
    commands: ['a=(-2)*(-2)+(-1)*(-4)+1*2+2*4', 'r=a/sqrt(10*40)', 'k=a/10'], values: { r: 0.9, k: 1.8 },
  },
  {
    prompt: '半径 3 的圆内接正十二边形。用角度制求十二边形周长 p 及面积 a。',
    commands: ['p=12*6*sin(15°)', 'a=12*9*sin(30°)/2'], values: { p: 18.634971247381493, a: 27 },
  },
  {
    prompt: '数列首项等于 1，后一项等于 2 加前一项的倒数。依次计算第二、第三、第四项，分别记作 a、b、c。',
    commands: ['a=2+1/1', 'b=2+1/a', 'c=2+1/b'], values: { a: 3, b: 7/3, c: 17/7 },
  },
  {
    prompt: '两点的极坐标为 (4,π/12) 和 (7,5π/12)。用弧度制算两点之间的直线距离 d，以及它们与极点组成的三角形面积 s。',
    angleUnit: 'radian', commands: ['d=sqrt(4^2+7^2-2*4*7*cos(pi/3))', 's=4*7*sin(pi/3)/2'], values: { d: Math.sqrt(37), s: 7*Math.sqrt(3) },
  },
  {
    prompt: '12 Ω 和 18 Ω 电阻并联后再串联一个 4.8 Ω 电阻，接在 24 V 理想电源两端。计算总电阻 r、总电流 i 以及 12 Ω 电阻消耗的功率 p。',
    commands: ['r=4.8+1/(1/12+1/18)', 'i=24/r', 'p=(24-4.8*i)^2/12'], values: { r: 12, i: 2, p: 17.28 },
  },
]

const cas = [
  {
    prompt: '将有限连分数 1/(2+1/(3+1/4)) 化为最简分数。',
    commands: ['ans=1/(2+1/(3+1/4))'], exact: /^13\s*\/\s*30$/,
  },
  {
    prompt: '解绝对值方程 |2x-3|=5，用带变量名的解集表示全部实根。',
    commands: ['ans=Solve(abs(2*x-3)=5,x)'], exact: /^\{(?:x = -1, x = 4|x = 4, x = -1)\}$/,
  },
  {
    prompt: '求分式方程 1/(x-1)+1/(x+1)=3/4 的实数解集，排除使原分母为零的值。',
    commands: ['ans=Solve(1/(x-1)+1/(x+1)=3/4,x)'], exact: /^\{(?:x = -1 \/ 3, x = 3|x = 3, x = -1 \/ 3)\}$/,
  },
  {
    prompt: '在有理数范围内将 x⁴-2x²+1 分解为一次因式的乘积，重复因子用幂表示。',
    commands: ['ans=Factor(x^4-2*x^2+1)'], exact: /^(?:\(x - 1\)² \(x \+ 1\)²|\(x \+ 1\)² \(x - 1\)²)$/,
  },
  {
    prompt: '求 (1+2x)⁷ 展开式中 x³ 项的系数。只保存系数的精确值。',
    commands: ['ans=Substitute(Derivative((1+2*x)^7,x,3),x,0)/6'], exact: /^280$/,
  },
  {
    prompt: '求 y=ln(1+x²) 在 x=2 处的切线斜率，给出最简分数。',
    commands: ['ans=Substitute(Derivative(ln(1+x^2),x),x,2)'], exact: /^4\s*\/\s*5$/,
  },
  {
    prompt: '函数 f(x,y)=x²y³+3xy-y，在点 (2,-1) 处关于 y 的一阶偏导数是多少？',
    commands: ['ans=Substitute(Substitute(Derivative(x^2*y^3+3*x*y-y,y),x,2),y,-1)'], exact: /^17$/,
  },
  {
    prompt: '求 x 趋于正无穷时 √(x²+5x)-x 的极限，保留精确值。',
    commands: ['ans=Limit(sqrt(x^2+5*x)-x,x,∞)'], exact: /^5\s*\/\s*2$/,
  },
  {
    prompt: '求 (e^x-1-x)/x² 在 x 趋于 0 时的极限。',
    commands: ['ans=Limit((exp(x)-1-x)/x^2,x,0)'], exact: /^1\s*\/\s*2$/,
  },
  {
    prompt: '对 √(4-x²) 从 0 到 2 作定积分，保留 π 的精确形式。',
    commands: ['ans=Integral(sqrt(4-x^2),x,0,2)'], exact: /^(?:π|pi)$/,
  },
  {
    prompt: '精确计算 sin³(x) 在区间 [0,π] 上的定积分，x 用弧度。',
    commands: ['ans=Integral(sin(x)^3,x,0,pi)'], exact: /^4\s*\/\s*3$/,
  },
  {
    prompt: '计算定积分，从 0 到 √3 积分 x/(1+x²) dx，保留对数形式。',
    commands: ['ans=Integral(x/(1+x^2),x,0,sqrt(3))'], exact: /^(?:ln\(2\)|ln\(4\)\s*\/\s*2)$/,
  },
  {
    prompt: '化简 (√5+√2)²-2√10，不使用小数近似。',
    commands: ['ans=Simplify((sqrt(5)+sqrt(2))^2-2*sqrt(10))'], exact: /^7$/,
  },
  {
    prompt: '求有限和 1³+2³+…+20³ 的精确值。',
    commands: ['ans=Sum(k^3,k,1,20)'], exact: /^44100$/,
  },
  {
    prompt: '解三元一次方程组 x+y+z=4，2x-y+z=8，x+2y-z=-3。按 x、y、z 顺序保存带变量的解集。',
    commands: ['ans=Solve({x+y+z=4,2*x-y+z=8,x+2*y-z=-3},{x,y,z})'], exact: /^\{\{x = 2, y = -1, z = 3\}\}$/,
  },
  {
    prompt: '求三阶矩阵的行列式。矩阵三行依次是 (2,1,-1)、(1,3,2)、(0,4,5)。',
    commands: ['ans=Determinant({{2,1,-1},{1,3,2},{0,4,5}})'], exact: /^5$/,
  },
].map(item => ({ ...item, prompt: item.prompt + '将最终结果保存为 ans。', exactName: 'ans' }))

export const holdout = Object.entries({ geometry, '3d': space, graphing, probability, scientific, cas })
  .flatMap(([mode, items]) => items.map((item, i) => ({
    id: 'v2-' + mode + '-' + String(i + 1).padStart(2, '0'), mode, ...item,
  })))
