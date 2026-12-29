// V3 was written after the runtime freeze. Reference commands never enter the model prompt.
const sqrt = Math.sqrt
const pi = Math.PI

const geometry = [
  {
    prompt: '在三角形 tri 中，A(0,0)、B(6,0)、C(2,4)。标出外心 O、垂心 H 和重心 G，作欧拉直线 l，测出 OH 的长度 d 和 OG/OH 的值 r。',
    commands: ['A=(0,0)', 'B=(6,0)', 'C=(2,4)', 'tri=Polygon(A,B,C)', 'O=(3,1)', 'H=(2,2)', 'G=(A+B+C)/3', 'l=Line(O,H)', 'd=Distance(O,H)', 'r=Distance(O,G)/d'],
    points: { A: [0,0], B: [6,0], C: [2,4], O: [3,1], H: [2,2], G: [8/3,4/3] }, types: { tri: 'triangle', l: 'line' },
    values: { tri: 12, d: sqrt(2), r: 1/3 }, probes: { 'Distance(G,l)': 0, 'Distance(H,l)': 0, 'Distance(O,l)': 0 },
  },
  {
    prompt: '一段圆弧经过 A(1,1) 和 B(5,1)，圆心 O 位于直线 l 上，l 的方程是 y=x+1。还原整圆 c，画 l 并标出 A、B、O，求半径 r 和整圆面积 s。',
    commands: ['A=(1,1)', 'B=(5,1)', 'l: y=x+1', 'O=(3,4)', 'c=Circle(O,A)', 'r=Radius(c)', 's=Area(c)'],
    points: { A: [1,1], B: [5,1], O: [3,4] }, types: { c: 'circle', l: 'line' }, values: { r: sqrt(13), s: 13*pi },
    probes: { 'Radius(c)': sqrt(13), 'Distance(O,Center(c))': 0, 'Distance(O,l)': 0, 'Distance((0,1),l)': 0 },
  },
  {
    prompt: '直角三角形的斜边 l 经过 B(12,0)、C(0,8)。画直线 l 和内接正方形 sq，后者一个顶点是原点 A，相邻顶点 P、Q 分别在正 x 轴、正 y 轴上，对角顶点 T 在斜边上。标出各点及正方形边长 len。',
    commands: ['B=(12,0)', 'C=(0,8)', 'l=Line(B,C)', 'A=(0,0)', 'P=(24/5,0)', 'Q=(0,24/5)', 'T=(24/5,24/5)', 'sq=Polygon(A,P,T,Q)', 'len=Distance(A,P)'],
    points: { A: [0,0], B: [12,0], C: [0,8], P: [24/5,0], Q: [0,24/5], T: [24/5,24/5] },
    types: { l: 'line', sq: 'quadrilateral' }, values: { sq: 576/25, len: 24/5 }, probes: { 'Distance(T,l)': 0, 'Distance(C,l)': 0 },
  },
  {
    prompt: '把矩形纸片 rect 的顶点 A(0,0) 折到对角顶点 C(6,4)，另两角 B(6,0)、D(0,4)。画纸片，标出折痕在 AB、CD 上的端点 P、Q，画折痕线段 s 并求实际长度。',
    commands: ['A=(0,0)', 'B=(6,0)', 'C=(6,4)', 'D=(0,4)', 'rect=Polygon(A,B,C,D)', 'P=(13/3,0)', 'Q=(5/3,4)', 's=Segment(P,Q)'],
    points: { A: [0,0], B: [6,0], C: [6,4], D: [0,4], P: [13/3,0], Q: [5/3,4] },
    types: { rect: 'quadrilateral', s: 'segment' }, values: { rect: 24, s: 4*sqrt(13)/3 }, probes: { 'Distance(P,s)': 0, 'Distance(Q,s)': 0 },
  },
  {
    prompt: '从边界为 0≤x≤10、0≤y≤10 的正方形地砖四角各切去一个直角边为 2 的等腰直角三角形。画余下的八边形 tile，从底边左端开始逆时针依次标 A 到 H，求面积 area 和周长 len。',
    commands: ['A=(2,0)', 'B=(8,0)', 'C=(10,2)', 'D=(10,8)', 'E=(8,10)', 'F=(2,10)', 'G=(0,8)', 'H=(0,2)', 'tile=Polygon(A,B,C,D,E,F,G,H)', 'area=Area(tile)', 'len=Perimeter(tile)'],
    points: { A: [2,0], B: [8,0], C: [10,2], D: [10,8], E: [8,10], F: [2,10], G: [0,8], H: [0,2] },
    types: { tile: 'polygon' }, values: { tile: 92, area: 92, len: 24+8*sqrt(2) }, probes: { 'Perimeter(tile)': 24+8*sqrt(2) },
  },
  {
    prompt: '圆 c 的圆心 O(5,0)，半径 3。从 P(0,0) 作割线 l，方程为 y=x/2。画圆和直线，标出近、远交点 A、B，把 PA 与 PB 的长度乘积记为 power，并算出弦长 len。',
    commands: ['O=(5,0)', 'P=(0,0)', 'c=Circle(O,3)', 'l: y=x/2', 'A=(4-4/sqrt(5),2-2/sqrt(5))', 'B=(4+4/sqrt(5),2+2/sqrt(5))', 'power=Distance(P,A)*Distance(P,B)', 'len=Distance(A,B)'],
    points: { O: [5,0], P: [0,0], A: [4-4/sqrt(5),2-2/sqrt(5)], B: [4+4/sqrt(5),2+2/sqrt(5)] },
    types: { c: 'circle', l: 'line' }, values: { power: 16, len: 4 }, probes: { 'Radius(c)': 3, 'Distance(O,Center(c))': 0, 'Distance(A,l)': 0, 'Distance(B,l)': 0 },
  },
  {
    prompt: '定位站 F(-5,0)、G(5,0) 接收到同一信号，路程差的绝对值恒为 6。画出完整的双曲线 hyp，标出两站与第一象限横坐标为 5 的定位点 P，分别测量 PF、PG 为 u、v。',
    commands: ['F=(-5,0)', 'G=(5,0)', 'hyp=Hyperbola(F,G,3)', 'P=(5,16/3)', 'u=Distance(P,F)', 'v=Distance(P,G)'],
    points: { F: [-5,0], G: [5,0], P: [5,16/3] }, types: { hyp: 'hyperbola' }, values: { u: 34/3, v: 16/3 },
    probes: { 'Distance(P,hyp)': 0, 'Distance((-3,0),hyp)': 0, 'Distance((3,0),hyp)': 0, 'Distance((-5,16/3),hyp)': 0 },
  },
  {
    prompt: '画直角梯形 trap，顶点 A(0,0)、B(12,0)、C(6,6)、D(0,6)。用平行于底边的线段 s 平分梯形面积。标出 s 在 AD、BC 上的端点 P、Q，求切线段长度和它到底边 AB 的距离 h。',
    commands: ['A=(0,0)', 'B=(12,0)', 'C=(6,6)', 'D=(0,6)', 'trap=Polygon(A,B,C,D)', 'h=12-3*sqrt(10)', 'P=(0,h)', 'Q=(12-h,h)', 's=Segment(P,Q)'],
    points: { A: [0,0], B: [12,0], C: [6,6], D: [0,6], P: [0,12-3*sqrt(10)], Q: [3*sqrt(10),12-3*sqrt(10)] },
    types: { trap: 'quadrilateral', s: 'segment' }, values: { trap: 54, s: 3*sqrt(10), h: 12-3*sqrt(10) }, probes: { 'Distance(P,s)': 0, 'Distance(Q,s)': 0 },
  },
  {
    prompt: '两条平行河岸 u、v 分别是 2x-y=5 和 2x-y=-5。过水面上的 P(2,1) 修一座最短的直桥，桥头 A 在 u 上，B 在 v 上。画两条河岸和桥段 s，标出三点，求全桥长度及 PA/PB 的比值 r。',
    commands: ['u: 2x-y=5', 'v: 2x-y=-5', 'P=(2,1)', 'A=(14/5,3/5)', 'B=(-6/5,13/5)', 's=Segment(A,B)', 'r=Distance(P,A)/Distance(P,B)'],
    points: { P: [2,1], A: [14/5,3/5], B: [-6/5,13/5] }, types: { u: 'line', v: 'line', s: 'segment' },
    values: { s: 2*sqrt(5), r: 1/4 }, probes: { 'Distance(A,u)': 0, 'Distance(B,v)': 0, 'Distance((0,-5),u)': 0, 'Distance((0,5),v)': 0, 'Distance(A,s)': 0, 'Distance(B,s)': 0 },
  },
  {
    prompt: 'A(0,0)、B(6,0)、C(0,8) 构成三角形 tri，P(8,4) 在外接圆上。从 P 向 AB、BC、CA 所在直线作垂足 D、E、F（可在延长线上）。画 tri 和过三垂足的西姆松线 l，标出各点，计算 DF 的长度 d。',
    commands: ['A=(0,0)', 'B=(6,0)', 'C=(0,8)', 'P=(8,4)', 'tri=Polygon(A,B,C)', 'D=(8,0)', 'E=ClosestPoint(Line(B,C),P)', 'F=(0,4)', 'l=Line(D,F)', 'd=Distance(D,F)'],
    points: { A: [0,0], B: [6,0], C: [0,8], P: [8,4], D: [8,0], E: [24/5,8/5], F: [0,4] },
    types: { tri: 'triangle', l: 'line' }, values: { tri: 24, d: 4*sqrt(5) }, probes: { 'Distance(D,l)': 0, 'Distance(E,l)': 0, 'Distance(F,l)': 0 },
  },
  {
    prompt: '三角形 tri 的顶点是 A(0,0)、B(12,0)、C(0,9)。D 内分 BC 且 BD:DC=1:2，E 是 AC 中点。画三角形和线段 s=AD、t=BE，标出 D、E、交点 P，求三角形 ABP 面积 area 及其占原三角形的比例 r。',
    commands: ['A=(0,0)', 'B=(12,0)', 'C=(0,9)', 'tri=Polygon(A,B,C)', 'D=(2B+C)/3', 'E=Midpoint(A,C)', 's=Segment(A,D)', 't=Segment(B,E)', 'P=Intersect(s,t)', 'area=6*y(P)', 'r=area/Area(tri)'],
    points: { A: [0,0], B: [12,0], C: [0,9], D: [8,3], E: [0,9/2], P: [6,9/4] }, types: { tri: 'triangle', s: 'segment', t: 'segment' },
    values: { tri: 54, s: sqrt(73), t: 3*sqrt(73)/2, area: 13.5, r: 1/4 }, probes: { 'Distance(P,s)': 0, 'Distance(P,t)': 0, 'Distance(A,s)': 0, 'Distance(B,t)': 0 },
  },
  {
    prompt: '折线 A(0,0)、B(4,0)、C(4,3) 的两段分别向三角形外侧作正方形。画下方的 down 和右侧的 rightSq，标出 A、B、C 和两个正方形的中心 P、Q（依次对应 down、rightSq）。画中心连线段 s 并求长。',
    commands: ['A=(0,0)', 'B=(4,0)', 'C=(4,3)', 'down=Polygon(A,B,(4,-4),(0,-4))', 'rightSq=Polygon(B,C,(7,3),(7,0))', 'P=(2,-2)', 'Q=(5.5,1.5)', 's=Segment(P,Q)'],
    points: { A: [0,0], B: [4,0], C: [4,3], P: [2,-2], Q: [5.5,1.5] }, types: { down: 'quadrilateral', rightSq: 'quadrilateral', s: 'segment' },
    values: { down: 16, rightSq: 9, s: sqrt(98)/2 }, probes: { 'Distance(P,s)': 0, 'Distance(Q,s)': 0, 'Distance(Centroid(down),P)': 0, 'Distance(Centroid(rightSq),Q)': 0 },
  },
  {
    prompt: '第一象限内与两条坐标轴都相切且经过 P(2,1) 的圆有几个？画出全部解，小圆记 c、大圆记 u，标出 P 及圆心 A、B（从小圆到大圆），求两个半径 r、t。',
    commands: ['P=(2,1)', 'A=(1,1)', 'B=(5,5)', 'c=Circle(A,P)', 'u=Circle(B,P)', 'r=Radius(c)', 't=Radius(u)'],
    points: { P: [2,1], A: [1,1], B: [5,5] }, types: { c: 'circle', u: 'circle' }, values: { r: 1, t: 5 },
    probes: { 'Radius(c)': 1, 'Radius(u)': 5, 'Distance(A,Center(c))': 0, 'Distance(B,Center(u))': 0 },
  },
  {
    prompt: '以原点 O 为圆心画半径 6 的整圆 c。矩形 rect 的底边在 x 轴上，上方两个顶点在圆上。画出面积最大的矩形，依次标左下 A、右下 B、右上 C、左上 D，求最大面积 area。',
    commands: ['O=(0,0)', 'c=Circle(O,6)', 'A=(-3*sqrt(2),0)', 'B=(3*sqrt(2),0)', 'C=(3*sqrt(2),3*sqrt(2))', 'D=(-3*sqrt(2),3*sqrt(2))', 'rect=Polygon(A,B,C,D)', 'area=Area(rect)'],
    points: { O: [0,0], A: [-3*sqrt(2),0], B: [3*sqrt(2),0], C: [3*sqrt(2),3*sqrt(2)], D: [-3*sqrt(2),3*sqrt(2)] },
    types: { c: 'circle', rect: 'quadrilateral' }, values: { rect: 36, area: 36 }, probes: { 'Radius(c)': 6, 'Distance(O,Center(c))': 0 },
  },
  {
    prompt: '作三角形 tri，A(0,0)、B(8,0)、C(0,15)。画与边 BC 及另外两边延长线相切的 A 旁切圆 exc，标出旁心 I 和 BC 上的切点 T，求半径 r。',
    commands: ['A=(0,0)', 'B=(8,0)', 'C=(0,15)', 'tri=Polygon(A,B,C)', 'I=(20,20)', 'T=ClosestPoint(Line(B,C),I)', 'exc=Circle(I,T)', 'r=Radius(exc)'],
    points: { A: [0,0], B: [8,0], C: [0,15], I: [20,20], T: [40/17,180/17] }, types: { tri: 'triangle', exc: 'circle' },
    values: { tri: 60, r: 20 }, probes: { 'Distance(I,Center(exc))': 0, 'Radius(exc)': 20, 'Distance(I,T)': 20 },
  },
  {
    prompt: '一次旋转把 A(5,1) 送到 P(2,4)，把 B(3,5) 送到 Q(-2,2)。用 AP 和 BQ 的垂直平分线 u、v 找出旋转中心 O。画出两线、五个点并求 OA 长度 d，说明最小旋转角和方向。',
    commands: ['A=(5,1)', 'P=(2,4)', 'B=(3,5)', 'Q=(-2,2)', 'u=PerpendicularBisector(A,P)', 'v=PerpendicularBisector(B,Q)', 'O=Intersect(u,v)', 'd=Distance(O,A)'],
    points: { A: [5,1], P: [2,4], B: [3,5], Q: [-2,2], O: [2,1] }, types: { u: 'line', v: 'line' },
    values: { d: 3 }, probes: { 'Distance(O,u)': 0, 'Distance(O,v)': 0, 'Distance((3.5,2.5),u)': 0, 'Distance((0.5,3.5),v)': 0 },
  },
  {
    prompt: '三个感应器在 A(-6,1)、B(4,1)、C(1,4)。标出三点，画能覆盖三者的最小圆盘的边界 c，标圆心 O。求半径 r，并算出 C 距边界的最短距离 gap。',
    commands: ['A=(-6,1)', 'B=(4,1)', 'C=(1,4)', 'O=Midpoint(A,B)', 'c=Circle(O,A)', 'r=Radius(c)', 'gap=r-Distance(O,C)'],
    points: { A: [-6,1], B: [4,1], C: [1,4], O: [-1,1] }, types: { c: 'circle' }, values: { r: 5, gap: 5-sqrt(13) },
    probes: { 'Radius(c)': 5, 'Distance(O,Center(c))': 0 },
  },
  {
    prompt: '三村分别在 A(-3,0)、B(3,0)、C(0,6)。选一个点 F 使到三个村的距离和最小。标出四点，画道路 u=FA、v=FB、w=FC 三条线段，求最小总长 len 并说明理由。',
    commands: ['A=(-3,0)', 'B=(3,0)', 'C=(0,6)', 'F=(0,sqrt(3))', 'u=Segment(F,A)', 'v=Segment(F,B)', 'w=Segment(F,C)', 'len=u+v+w'],
    points: { A: [-3,0], B: [3,0], C: [0,6], F: [0,sqrt(3)] }, types: { u: 'segment', v: 'segment', w: 'segment' },
    values: { u: 2*sqrt(3), v: 2*sqrt(3), w: 6-sqrt(3), len: 6+3*sqrt(3) },
    probes: { 'Distance(F,u)': 0, 'Distance(F,v)': 0, 'Distance(F,w)': 0, 'Distance(A,u)': 0, 'Distance(B,v)': 0, 'Distance(C,w)': 0 },
  },
  {
    prompt: '把三角形 tri 的三个顶点 A(0,1)、B(3,1)、C(1,3) 分别按 (x,y)→(2x+y,x-y) 变到 P、Q、R。画出 tri 和像三角形 img，标出六点，求像与原图的面积比 k，并说明顶点绕行方向是否改变。',
    commands: ['A=(0,1)', 'B=(3,1)', 'C=(1,3)', 'tri=Polygon(A,B,C)', 'P=(1,-1)', 'Q=(7,2)', 'R=(5,-2)', 'img=Polygon(P,Q,R)', 'k=Area(img)/Area(tri)'],
    points: { A: [0,1], B: [3,1], C: [1,3], P: [1,-1], Q: [7,2], R: [5,-2] }, types: { tri: 'triangle', img: 'triangle' }, values: { tri: 3, img: 9, k: 3 },
  },
  {
    prompt: '点 D(5,6) 关于直线 l（y=x）的镜像是 B。画 l 和以 A(-2,1) 为圆心、半径 4 的圆 c，标出 D、B 和 A。在 c 上创建可拖动点 P，以 Q 为 PB 的中点，用 Locus 生成 Q 的动态轨迹 k。标出轨迹中心 M，求轨迹半径 r。',
    commands: ['D=(5,6)', 'l: y=x', 'B=Reflect(D,l)', 'A=(-2,1)', 'c=Circle(A,4)', 'P=Point(c)', 'Q=Midpoint(P,B)', 'k=Locus(Q,P)', 'M=Midpoint(A,B)', 'r=Distance(M,Q)'],
    points: { A: [-2,1], D: [5,6], B: [6,5], M: [2,3] }, types: { l: 'line', c: 'circle', P: 'point', Q: 'point', k: 'locus' },
    values: { r: 2 }, probes: { 'Radius(c)': 4, 'Distance(A,Center(c))': 0, 'Distance((0,0),l)': 0, 'Distance((1,1),l)': 0 }, locus: { radius: 4 },
  },
]

const space = [
  {
    prompt: '一个球在第一卦限内，同时与三个坐标平面相切，最高点是 T(2,2,4)。画球 sph，标出球心 O、T 和它在 xy、yz、xz 平面上的切点 A、B、C，计算体积 vol。',
    commands: ['T=(2,2,4)', 'O=(2,2,2)', 'sph=Sphere(O,2)', 'A=(2,2,0)', 'B=(0,2,2)', 'C=(2,0,2)', 'vol=Volume(sph)'],
    points: { T: [2,2,4], O: [2,2,2], A: [2,2,0], B: [0,2,2], C: [2,0,2] }, types: { sph: 'sphere' }, values: { vol: 32*pi/3 },
    probes: { 'Distance(O,Center(sph))': 0, 'Radius(sph)': 2 },
  },
  {
    prompt: '射线从原点 O 指向 T(6,9,3)，依次穿过平行平面 p（x+y+z=6）和 q（x+y+z=12）。画两个平面与交点 A、B 之间的线段 s，标出 O、T、A、B，求穿越长度。',
    commands: ['O=(0,0,0)', 'T=(6,9,3)', 'p=Plane((6,0,0),(0,6,0),(0,0,6))', 'q=Plane((12,0,0),(0,12,0),(0,0,12))', 'A=(2,3,1)', 'B=(4,6,2)', 's=Segment(A,B)'],
    points: { O: [0,0,0], T: [6,9,3], A: [2,3,1], B: [4,6,2] }, types: { p: 'plane', q: 'plane', s: 'segment' }, values: { s: sqrt(14) },
    probes: { 'Distance(A,p)': 0, 'Distance((6,0,0),p)': 0, 'Distance((0,0,6),p)': 0, 'Distance(B,q)': 0, 'Distance((12,0,0),q)': 0, 'Distance((0,12,0),q)': 0, 'Distance(A,s)': 0, 'Distance(B,s)': 0 },
  },
  {
    prompt: '两个半径均为 5 的球 u 和 v，球心分别是 A(0,0,0) 和 B(6,0,0)。作两球及其相交的圆 ring，标出 A、B 和圆心 M，求交圆半径 r。',
    commands: ['A=(0,0,0)', 'B=(6,0,0)', 'u=Sphere(A,5)', 'v=Sphere(B,5)', 'M=Midpoint(A,B)', 'ring=Circle((3,4,0),(3,0,4),(3,-4,0))', 'R=(3,4,0)', 'r=Distance(M,R)'],
    points: { A: [0,0,0], B: [6,0,0], M: [3,0,0] }, types: { u: 'sphere', v: 'sphere', ring: 'circle' }, values: { r: 4 },
    probes: { 'Distance(A,Center(u))': 0, 'Distance(B,Center(v))': 0, 'Radius(u)': 5, 'Radius(v)': 5, 'Distance(M,Center(ring))': 0, 'Radius(ring)': 4, 'Distance((3,4,0),ring)': 0, 'Distance((3,0,4),ring)': 0 },
  },
  {
    prompt: '一根杆 s 两端为 A(-2,1,4)、B(3,2,2)。光沿向量 (1,-2,-1) 照向地面 z=0。标出端点和 A、B 的影子 P、Q，分别画杆和地面影子线段 t，求影长与杆长的比值 k。',
    commands: ['A=(-2,1,4)', 'B=(3,2,2)', 'P=(2,-7,0)', 'Q=(5,-2,0)', 's=Segment(A,B)', 't=Segment(P,Q)', 'd=Distance(P,Q)', 'h=Distance(A,B)', 'k=d/h'],
    points: { A: [-2,1,4], B: [3,2,2], P: [2,-7,0], Q: [5,-2,0] }, types: { s: 'segment', t: 'segment' },
    values: { s: sqrt(30), t: sqrt(34), k: sqrt(34/30) }, probes: { 'Distance(A,s)': 0, 'Distance(B,s)': 0, 'Distance(P,t)': 0, 'Distance(Q,t)': 0 },
  },
  {
    prompt: '画四面体 pyr，顶点 O(0,0,0)、A(8,0,0)、B(0,6,0)、C(0,0,10)。截面 cut 经过 OA、OB、OC 的中点 P、Q、R。标出三中点，画截面三角形，求截面面积 area 和四面体体积 vol。',
    commands: ['O=(0,0,0)', 'A=(8,0,0)', 'B=(0,6,0)', 'C=(0,0,10)', 'pyr=Pyramid(O,A,B,C)', 'P=Midpoint(O,A)', 'Q=Midpoint(O,B)', 'R=Midpoint(O,C)', 'cut=Polygon(P,Q,R)', 'area=Area(cut)', 'vol=Volume(pyr)'],
    points: { O: [0,0,0], A: [8,0,0], B: [0,6,0], C: [0,0,10], P: [4,0,0], Q: [0,3,0], R: [0,0,5] },
    types: { pyr: ['pyramid','tetrahedron'], cut: 'triangle' }, values: { pyr: 80, cut: sqrt(769)/2, area: sqrt(769)/2, vol: 80 },
    probes: { 'Perimeter(cut)': 5+sqrt(34)+sqrt(41) },
  },
  {
    prompt: '三棱柱 pr 的底面 A(0,0,1)、B(4,0,1)、C(0,3,1) 沿 (2,1,6) 平移到顶面。顶点 A 的对应点为 T。画出斜棱柱和侧棱线段 s=AT，标出 A、B、C、T，给出侧棱长、棱柱的高和体积 vol。',
    commands: ['A=(0,0,1)', 'B=(4,0,1)', 'C=(0,3,1)', 'T=(2,1,7)', 'pr=Prism(A,B,C,T)', 's=Segment(A,T)', 'vol=Volume(pr)'],
    points: { A: [0,0,1], B: [4,0,1], C: [0,3,1], T: [2,1,7] }, types: { pr: 'prism', s: 'segment' }, values: { pr: 36, s: sqrt(41), vol: 36 },
    probes: { 'Distance(A,s)': 0, 'Distance(T,s)': 0, 'Volume(pr)': 36 },
  },
  {
    prompt: '圆柱的两底中心 A(0,0,0)、B(0,6,8)，轴截面是正方形。标出两个中心并作圆柱 cyl，求高 h、半径 r 和体积 vol。',
    commands: ['A=(0,0,0)', 'B=(0,6,8)', 'h=Distance(A,B)', 'r=h/2', 'cyl=Cylinder(A,B,r)', 'vol=Volume(cyl)'],
    points: { A: [0,0,0], B: [0,6,8] }, types: { cyl: 'cylinder' }, values: { h: 10, r: 5, vol: 250*pi },
    probes: { 'Volume(cyl)': 250*pi },
  },
  {
    prompt: '半径 5 的球 sph 以原点 O 为中心。一正圆锥 con 内接于球，顶点 T 为球面最高点，底面位于 z=-3。标出 O、T、底面圆心 M 和底圆上 x 最大的点 P，画两立体并求圆锥半径 r 及体积 vol。',
    commands: ['O=(0,0,0)', 'T=(0,0,5)', 'M=(0,0,-3)', 'P=(4,0,-3)', 'sph=Sphere(O,5)', 'r=Distance(P,M)', 'con=Cone(M,T,r)', 'vol=Volume(con)'],
    points: { O: [0,0,0], T: [0,0,5], M: [0,0,-3], P: [4,0,-3] }, types: { sph: 'sphere', con: 'cone' },
    values: { r: 4, vol: 128*pi/3 }, probes: { 'Radius(sph)': 5, 'Distance(O,Center(sph))': 0, 'Volume(con)': 128*pi/3 },
  },
  {
    prompt: '长方体 box 的底面连续四点 A(0,0,0)、B(5,0,0)、C(5,4,0)、D(0,4,0)，A 正上方的顶点 T 高 3。沿过 AC 且平行 z 轴的平面切开。画长方体和截面四边形 cut，标出 T 及 C 正上方的点 U，求截面面积 area。',
    commands: ['A=(0,0,0)', 'B=(5,0,0)', 'C=(5,4,0)', 'D=(0,4,0)', 'T=(0,0,3)', 'base=Polygon(A,B,C,D)', 'box=Prism(base,T)', 'U=(5,4,3)', 'cut=Polygon(A,C,U,T)', 'area=Area(cut)'],
    points: { A: [0,0,0], B: [5,0,0], C: [5,4,0], D: [0,4,0], T: [0,0,3], U: [5,4,3] },
    types: { box: 'prism', cut: 'quadrilateral' }, values: { box: 60, cut: 3*sqrt(41), area: 3*sqrt(41) }, probes: { 'Perimeter(cut)': 6+2*sqrt(41) },
  },
  {
    prompt: '绕经过 A(0,0,0) 和 B(1,1,1) 的轴 l 将点 P(4,-2,3) 旋转 180° 得 Q。画 l 和线段 s=PQ，标出 A、B、P、Q 和 P 在轴上的投影 H，求旋转半径 r。',
    commands: ['A=(0,0,0)', 'B=(1,1,1)', 'P=(4,-2,3)', 'l=Line(A,B)', 'H=(5/3,5/3,5/3)', 'Q=(-2/3,16/3,1/3)', 's=Segment(P,Q)', 'r=Distance(P,H)'],
    points: { A: [0,0,0], B: [1,1,1], P: [4,-2,3], H: [5/3,5/3,5/3], Q: [-2/3,16/3,1/3] },
    types: { l: 'line', s: 'segment' }, values: { s: 2*sqrt(62/3), r: sqrt(62/3) },
    probes: { 'Distance(A,l)': 0, 'Distance(B,l)': 0, 'Distance(P,s)': 0, 'Distance(Q,s)': 0, 'Distance(H,l)': 0 },
  },
  {
    prompt: '一个三棱锥以 B(4,0,0)、C(0,6,0)、D(0,0,12) 为底面三顶点，顶点 A 为原点。画三棱锥 pyr、底面所在平面 pl 和高线段 s，标出垂足 H，求高 h 及体积 vol。',
    commands: ['A=(0,0,0)', 'B=(4,0,0)', 'C=(0,6,0)', 'D=(0,0,12)', 'pyr=Pyramid(B,C,D,A)', 'pl=Plane(B,C,D)', 'H=(18/7,12/7,6/7)', 's=Segment(A,H)', 'h=Distance(A,H)', 'vol=Volume(pyr)'],
    points: { A: [0,0,0], B: [4,0,0], C: [0,6,0], D: [0,0,12], H: [18/7,12/7,6/7] },
    types: { pyr: ['pyramid','tetrahedron'], pl: 'plane', s: 'segment' }, values: { pyr: 48, s: 12/sqrt(14), h: 12/sqrt(14), vol: 48 },
    probes: { 'Distance(B,pl)': 0, 'Distance(C,pl)': 0, 'Distance(D,pl)': 0, 'Distance(A,s)': 0, 'Distance(H,s)': 0 },
  },
  {
    prompt: '正方体 box 底面连续三顶点 A(-1,1,1)、B(3,1,1)、C(3,5,1)，其余部分在底面上方。画正方体和内切球 sph，标出球心 O 与上底面的切点 T，求球占正方体的体积比例 k。',
    commands: ['A=(-1,1,1)', 'B=(3,1,1)', 'C=(3,5,1)', 'box=Cube(A,B,C)', 'O=(1,3,3)', 'T=(1,3,5)', 'sph=Sphere(O,2)', 'v=Volume(sph)', 'w=Volume(box)', 'k=v/w'],
    points: { A: [-1,1,1], B: [3,1,1], C: [3,5,1], O: [1,3,3], T: [1,3,5] }, types: { box: 'cube', sph: 'sphere' }, values: { box: 64, k: pi/6 },
    probes: { 'Radius(sph)': 2, 'Distance(O,Center(sph))': 0, 'Volume(box)': 64 },
  },
  {
    prompt: '两火花点 A(1,2,-1)、B(5,-2,3)。画所有与 A、B 等距的点组成的平面 pl，及线段 s=AB。标出两端点、中点 M 和 pl 与 z 轴的交点 Z，求 ZA 的距离 d。',
    commands: ['A=(1,2,-1)', 'B=(5,-2,3)', 's=Segment(A,B)', 'M=Midpoint(A,B)', 'pl=Plane(M,(4,0,0),(0,-4,0))', 'Z=(0,0,4)', 'd=Distance(Z,A)'],
    points: { A: [1,2,-1], B: [5,-2,3], M: [3,0,1], Z: [0,0,4] }, types: { pl: 'plane', s: 'segment' }, values: { s: 4*sqrt(3), d: sqrt(30) },
    probes: { 'Distance(M,pl)': 0, 'Distance(Z,pl)': 0, 'Distance((0,-4,0),pl)': 0, 'Distance(A,s)': 0, 'Distance(B,s)': 0 },
  },
  {
    prompt: '地形高程为 f(x,y)=x²+y²-4x+2y+2。画曲面 f 并标出最低点 V。高度 z=6 的水平等高线为圆 ring，画在正确高度，标出其圆心 M 与最东端（x 最大）E，求半径 r。',
    commands: ['f(x,y)=x^2+y^2-4x+2y+2', 'V=(2,-1,-3)', 'M=(2,-1,6)', 'E=(5,-1,6)', 'ring=Circle(E,(2,2,6),(-1,-1,6))', 'r=Distance(M,E)'],
    points: { V: [2,-1,-3], M: [2,-1,6], E: [5,-1,6] }, types: { f: 'multivariablefunction', ring: 'circle' }, values: { r: 3 },
    probes: { 'f(0,0)': 2, 'f(2,-1)': -3, 'f(5,-1)': 6, 'f(-1,3)': 22, 'Radius(ring)': 3, 'Distance(M,Center(ring))': 0, 'Distance(E,ring)': 0, 'Distance((2,2,6),ring)': 0 },
  },
  {
    prompt: '三角形薄板 tri 的顶点 A(0,1,1)、B(4,1,4)、C(0,4,1)。在 z=0 上画它的正投影三角形 shadow，对应点依次命名 P、Q、R。画出原薄板并求两面积 area、proj 及投影面积除以原面积的比值 k。',
    commands: ['A=(0,1,1)', 'B=(4,1,4)', 'C=(0,4,1)', 'tri=Polygon(A,B,C)', 'P=(0,1,0)', 'Q=(4,1,0)', 'R=(0,4,0)', 'shadow=Polygon(P,Q,R)', 'area=Area(tri)', 'proj=Area(shadow)', 'k=proj/area'],
    points: { A: [0,1,1], B: [4,1,4], C: [0,4,1], P: [0,1,0], Q: [4,1,0], R: [0,4,0] }, types: { tri: 'triangle', shadow: 'triangle' },
    values: { tri: 7.5, shadow: 6, area: 7.5, proj: 6, k: 4/5 }, probes: { 'Perimeter(tri)': 8+sqrt(34), 'Perimeter(shadow)': 12 },
  },
  {
    prompt: '画鞍面 f(x,y)=x²-y² 和水平面 pl（z=0）。把交集画成两条空间直线，y 随 x 增大的记 u，另一条记 v。标出 x=3 时 u、v 上的点 P、Q，测量两点距离 len。',
    commands: ['f(x,y)=x^2-y^2', 'O=(0,0,0)', 'P=(3,3,0)', 'Q=(3,-3,0)', 'pl=Plane(O,P,Q)', 'u=Line(O,P)', 'v=Line(O,Q)', 'len=Distance(P,Q)'],
    points: { P: [3,3,0], Q: [3,-3,0] }, types: { f: 'multivariablefunction', pl: 'plane', u: 'line', v: 'line' }, values: { len: 6 },
    probes: { 'f(0,0)': 0, 'f(2,1)': 3, 'f(-1,-3)': -8, 'f(3,-3)': 0, 'Distance(P,u)': 0, 'Distance(Q,v)': 0, 'Distance((0,0,0),u)': 0, 'Distance((0,0,0),v)': 0, 'Distance(P,pl)': 0, 'Distance(Q,pl)': 0, 'Distance((0,0,0),pl)': 0 },
  },
]

const graphing = [
  {
    prompt: '画累计水费函数 f。用水 x 吨（x≥0），前 10 吨每吨 2 元，接下来 5 吨每吨 3 元，再多的部分每吨 5 元。标出两处折点 A、B（从左至右），求 18 吨水的费用 cost。',
    commands: ['f(x)=If(x<=10,2*x,If(x<=15,20+3*(x-10),35+5*(x-15)))', 'A=(10,f(10))', 'B=(15,f(15))', 'cost=f(18)'],
    functions: { f: { 0: 0, 4: 8, 10: 20, 12: 26, 15: 35, 16: 40, 18: 50 } },
    points: { A: [10,20], B: [15,35] }, values: { cost: 50 },
  },
  {
    prompt: '产量为 x 时，销售收入 f(x)=x(24-x)，总成本 g(x)=4x+64。绘制收入、成本和利润函数 h，标出收入与成本的两个交点 A、B（按产量递增），再标出利润曲线的最高点 M，说明盈利区间。',
    commands: ['f(x)=x*(24-x)', 'g(x)=4*x+64', 'h(x)=f(x)-g(x)', 'A=(4,f(4))', 'B=(16,f(16))', 'M=(10,h(10))'],
    functions: { f: { 0: 0, 6: 108, 12: 144, 22: 44 }, g: { 0: 64, 5: 84, 16: 128 }, h: { 0: -64, 4: 0, 10: 36, 16: 0, 20: -64 } },
    points: { A: [4,80], B: [16,128], M: [10,36] },
  },
  {
    prompt: '画三次函数 f(x)=x³-3x，另画它在 x=2 处的切线 g。标出切点 T 和切线与原曲线的另一交点 P，把两点的横坐标之差 x(T)-x(P) 记为 d。',
    commands: ['f(x)=x^3-3*x', 'g(x)=9*x-16', 'T=(2,f(2))', 'P=(-4,f(-4))', 'd=x(T)-x(P)'],
    functions: { f: { '-4': -52, '-2': -2, 0: 0, 1: -2, 3: 18 }, g: { '-4': -52, 0: -16, 2: 2, 3: 11 } },
    points: { T: [2,2], P: [-4,-52] }, values: { d: 6 },
  },
  {
    prompt: '函数 f 在 x<2 时等于 x²，在 x≥2 时等于 ax+b。要求接合处函数值、左右导数都相等。求参数 a、b 并分别保存，画出完整的 f 和导函数 g，标出 f 在接合处的点 P。',
    commands: ['a=4', 'b=-4', 'f(x)=If(x<2,x^2,a*x+b)', 'g(x)=If(x<2,2*x,a)', 'P=(2,f(2))'],
    functions: { f: { '-2': 4, 0: 0, '1.9': 3.61, 2: 4, '2.1': 4.4, 4: 12 }, g: { '-1': -2, 1: 2, 2: 4, 3: 4, 10: 4 } },
    points: { P: [2,4] }, values: { a: 4, b: -4 },
  },
  {
    prompt: '画对数曲线 f(x)=ln(x)/x（x>0）和水平切线 g，标出最大值点 M 和曲线的零点 R，求最大值 h。',
    commands: ['f(x)=ln(x)/x', 'g(x)=1/exp(1)', 'M=(exp(1),f(exp(1)))', 'R=(1,0)', 'h=y(M)'],
    functions: { f: { '0.5': -2*Math.LN2, 1: 0, 2: Math.LN2/2, 4: Math.LN2/2, 10: Math.LN10/10 }, g: { '-1': 1/Math.E, 1: 1/Math.E, 3: 1/Math.E } },
    points: { M: [Math.E,1/Math.E], R: [1,0] }, values: { h: 1/Math.E },
  },
  {
    prompt: '已知 f(x)=|x-2| 和 g(x)=x²-1。绘制 f、g 以及两种复合函数 u(x)=f(g(x))、v(x)=g(f(x))。把 u(-1)、v(-1) 分别记为 a、b，说明能否交换顺序。',
    commands: ['f(x)=abs(x-2)', 'g(x)=x^2-1', 'u(x)=f(g(x))', 'v(x)=g(f(x))', 'a=u(-1)', 'b=v(-1)'],
    functions: { f: { '-1': 3, 0: 2, 2: 0, 3: 1 }, g: { 0: -1, 1: 0, 2: 3 }, u: { '-2': 1, '-1': 2, 0: 3, 2: 1, 3: 6 }, v: { '-2': 15, '-1': 8, 0: 3, 2: -1, 3: 0 } },
    values: { a: 2, b: 8 },
  },
  {
    prompt: '作有理函数 f(x)=(x²+2x+5)/(x+1) 与它的斜渐近线 g。标出 f 在左、右两支上的极值点 A、B（按横坐标排序），判断各为极大还是极小。',
    commands: ['f(x)=(x^2+2*x+5)/(x+1)', 'g(x)=x+1', 'A=(-3,f(-3))', 'B=(1,f(1))'],
    functions: { f: { '-5': -5, '-3': -4, '-2': -5, 0: 5, 1: 4, 3: 5 }, g: { '-3': -2, '-1': 0, 2: 3, 4: 5 } },
    points: { A: [-3,-4], B: [1,4] },
  },
  {
    prompt: '把 f(x)=sin(x)+cos(x) 与 g(x)=1 画在同一坐标系中，用弧度制。标出半开区间 [0,2π) 内两曲线的全部交点 A、B（从左到右），以及 f 在此区间的最高点 M。',
    commands: ['f(x)=sin(x)+cos(x)', 'g(x)=1', 'A=(0,1)', 'B=(pi/2,1)', 'M=(pi/4,sqrt(2))'],
    functions: { f: { '-1': Math.cos(1)-Math.sin(1), 0: 1, 1: Math.sin(1)+Math.cos(1), 4: Math.sin(4)+Math.cos(4) }, g: { 0: 1, 2: 1, 6: 1 } },
    points: { A: [0,1], B: [pi/2,1], M: [pi/4,sqrt(2)] },
  },
  {
    prompt: '对任意实数 x，令 f(x) 为 x 到最近一个奇整数的距离。画出完整的周期折线 f，标出 [-2,2] 上两个零点 A、B（从左到右）。将 f(-2.2)、f(4.5) 依次记为 a、b，说明最小正周期。',
    commands: ['f(x)=abs(x-2*floor(x/2)-1)', 'A=(-1,0)', 'B=(1,0)', 'a=f(-2.2)', 'b=f(4.5)'],
    functions: { f: { '-5': 0, '-4.25': 0.75, '-2.2': 0.8, '-1': 0, 0: 1, 1: 0, 2: 1, '2.25': 0.75, '4.5': 0.5 } },
    points: { A: [-1,0], B: [1,0] }, values: { a: 0.8, b: 0.5 },
  },
  {
    prompt: '画 f(x)=(x-1)²+2 在 x≥1 上的分支及其反函数 g。标出两条图像的起点 A、B（分别属于 f、g），再标出 f 上横坐标为 4 的点 P 和它关于 y=x 的对称点 Q。',
    commands: ['f(x)=If(x>=1,(x-1)^2+2)', 'g(x)=If(x>=2,1+sqrt(x-2))', 'A=(1,2)', 'B=(2,1)', 'P=(4,f(4))', 'Q=(11,g(11))'],
    functions: { f: { 1: 2, 2: 3, 3: 6, 4: 11, 6: 27 }, g: { 2: 1, 3: 2, 6: 3, 11: 4, 18: 5 } },
    probes: { 'IsDefined(f(0))': 0, 'IsDefined(g(1))': 0 }, points: { A: [1,2], B: [2,1], P: [4,11], Q: [11,4] },
  },
  {
    prompt: '两个传感器在数轴上的位置分别是 -2 和 4，对位置 x 的误差代价为 f(x)=2(x+2)²+(x-4)²。画出 f 和它的导函数 g，标出 f 的最低点 M 与 g 的零点 P，把最小代价记为 cost。',
    commands: ['f(x)=2*(x+2)^2+(x-4)^2', 'g(x)=6*x', 'M=(0,24)', 'P=(0,0)', 'cost=f(0)'],
    functions: { f: { '-2': 36, 0: 24, 1: 27, 4: 72 }, g: { '-2': -12, 0: 0, 3: 18 } },
    points: { M: [0,24], P: [0,0] }, values: { cost: 24 },
  },
  {
    prompt: '令 f(x)=|x-1|，g(x) 是从 0 到 x 对 f(t) 积分得到的有向累积量。画 f、g，标出 g 上横坐标为 -1、1、3 的点 A、B、C，说明负横坐标处为何这样取符号。',
    commands: ['f(x)=abs(x-1)', 'g(x)=If(x<=1,x-x^2/2,1/2+(x-1)^2/2)', 'A=(-1,g(-1))', 'B=(1,g(1))', 'C=(3,g(3))'],
    functions: { f: { '-2': 3, 0: 1, 1: 0, 2: 1, 4: 3 }, g: { '-2': -4, '-1': -1.5, 0: 0, '0.5': 0.375, 1: 0.5, 2: 1, 3: 2.5 } },
    points: { A: [-1,-1.5], B: [1,0.5], C: [3,2.5] },
  },
  {
    prompt: '两组菌落的理想化数量分别为 f(x)=3^x 和 g(x)=81·3^(-x)，x 是小时数。画两函数和它们的和 h，标出两组相等的点 P 以及总量最低点 M，解释为何在同一时刻取得。',
    commands: ['f(x)=3^x', 'g(x)=81*3^(-x)', 'h(x)=f(x)+g(x)', 'P=(2,9)', 'M=(2,18)'],
    functions: { f: { 0: 1, 1: 3, 2: 9, 3: 27 }, g: { 0: 81, 1: 27, 2: 9, 3: 3 }, h: { 0: 82, 1: 30, 2: 18, 3: 30, 4: 82 } },
    points: { P: [2,9], M: [2,18] },
  },
  {
    prompt: '对 f(x)=1/(1+x)，从 x₀=1 开始取 x₁=f(x₀)、x₂=f(x₁)。画出 f 和直线 g(x)=x，标出第一步点 A(x₀,x₁)、过渡点 B(x₁,x₁)、第二步点 C(x₁,x₂) 和第一象限的不动点 P。',
    commands: ['f(x)=1/(1+x)', 'g(x)=x', 'A=(1,1/2)', 'B=(1/2,1/2)', 'C=(1/2,2/3)', 'P=((sqrt(5)-1)/2,(sqrt(5)-1)/2)'],
    functions: { f: { '-2': -1, 0: 1, '0.5': 2/3, 1: 0.5, 3: 0.25 }, g: { '-1': -1, 0: 0, 2: 2 } },
    points: { A: [1,1/2], B: [1/2,1/2], C: [1/2,2/3], P: [(sqrt(5)-1)/2,(sqrt(5)-1)/2] },
  },
  {
    prompt: '画 f(x)=x³ 和连接 A(0,0)、B(3,27) 的整条割线 g。在 0<x<3 内找到切线与 g 平行的点 T，画这条切线 h。标明 A、B、T。',
    commands: ['f(x)=x^3', 'A=(0,0)', 'B=(3,27)', 'g(x)=9*x', 'T=(sqrt(3),3*sqrt(3))', 'h(x)=9*x-6*sqrt(3)'],
    functions: { f: { '-2': -8, 0: 0, 1: 1, 3: 27 }, g: { '-1': -9, 0: 0, 3: 27 }, h: { '-1': -9-6*sqrt(3), 0: -6*sqrt(3), 3: 27-6*sqrt(3) } },
    points: { A: [0,0], B: [3,27], T: [sqrt(3),3*sqrt(3)] },
  },
  {
    prompt: '画软阈值函数 f。输入 x 的绝对值不超过 2 时输出 0，否则保持符号并将绝对值减少 2。另画 g(x)=x/2，标出两图像按横坐标排序的全部交点 A、B、C。',
    commands: ['f(x)=If(x< -2,x+2,If(x<=2,0,x-2))', 'g(x)=x/2', 'A=(-4,-2)', 'B=(0,0)', 'C=(4,2)'],
    functions: { f: { '-6': -4, '-3': -1, '-2': 0, '-1': 0, 0: 0, 2: 0, 3: 1, 6: 4 }, g: { '-3': -1.5, 0: 0, 4: 2 } },
    points: { A: [-4,-2], B: [0,0], C: [4,2] },
  },
]

// Expected probabilities and quantiles were independently computed with SciPy.
const probability = [
  {
    prompt: '甲乙进行五局三胜制比赛，甲每局独立取胜的概率为 0.6。已知甲输掉首局，求甲最终夺冠的条件概率 p。',
    commands: ['p=1-BinomialDist(4,0.6,2,true)'], values: { p: 0.4752 },
  },
  {
    prompt: '盒内有红、蓝、白筹码各 12、8、5 枚。随机不放回取 6 枚，问红色和蓝色都至少出现一次的概率 p。',
    commands: ['p=1-HyperGeometric(25,12,6,0,false)-HyperGeometric(25,8,6,0,false)'], values: { p: 0.92042913608131 },
  },
  {
    prompt: '每次独立试射的命中率是 28%，命中即停，最多试 5 次。求首次命中恰好出现在奇数次试射的概率 p，五次全失不计。',
    commands: ['p=Pascal(1,0.28,0,false)+Pascal(1,0.28,2,false)+Pascal(1,0.28,4,false)'], values: { p: 0.5003987968 },
  },
  {
    prompt: '同一小时内，两个窗口的接待人数分别独立服从均值为 4、6 的泊松分布。已知这一小时共接待 8 人，求第一个窗口接待人数不少于一半的条件概率 p。',
    commands: ['p=1-BinomialDist(8,0.4,3,true)'], values: { p: 0.4059136 },
  },
  {
    prompt: '每个独立样本可用的概率为 30%。要以至少 95% 的把握拿到 5 个或更多可用样本，最少准备多少个样本？保存总数 n，并把准备 n 个时达标的概率记作 p。',
    commands: ['u=InversePascal(5,0.3,0.95)', 'n=u+5', 'p=1-BinomialDist(n,0.3,4,true)'], values: { n: 28, p: 0.952573108265584 },
  },
  {
    prompt: '40 份档案中有 9 份需复核，随机不放回抽 10 份。为使抽出的待复核数不超过 q 的概率至少为 90%，整数 q 最小取多少？保存 q 及该上限对应的累计概率 p。',
    commands: ['q=InverseHyperGeometric(40,9,10,0.9)', 'p=HyperGeometric(40,9,10,q,true)'], values: { q: 4, p: 0.9714297396185941 },
  },
  {
    prompt: '每分钟收到的信号数量服从均值 3.2 的泊松分布。日志自动删除信号数为 0 的分钟。随机选一条保留的分钟记录，其中恰有两次信号的概率 p 是多少？',
    commands: ['p=Poisson(3.2,2,false)/(1-Poisson(3.2,0,false))'], values: { p: 0.2175711645587911 },
  },
  {
    prompt: '从均值 42、标准差 10 的正态总体独立抽取 25 次。样本均值与总体均值之差的绝对值小于 3 的概率 p 是多少？',
    commands: ['p=Normal(42,2,39,45)'], values: { p: 0.8663855974622838 },
  },
  {
    prompt: '正态变量 X 的标准差为 2.4，95% 分位数是 13。反推出均值 m，再算出 P(X<8) 并保存为 p。',
    commands: ['m=13-InverseNormal(0,2.4,0.95)', 'p=Normal(m,2.4,8,true)'], values: { m: 9.052351295316466, p: 0.33051928898004534 },
  },
  {
    prompt: '两项任务同时开始，完成时间相互独立，分别为均值 3 分钟和 5 分钟的指数随机变量。两项任务全部完成才算结束，求在 4 分钟内结束的概率 p。',
    commands: ['p=Exponential(1/3,4,true)*Exponential(1/5,4,true)'], values: { p: 0.4055157267808554 },
  },
  {
    prompt: '三个独立加工环节串联运行，每个环节用时服从速率为 2 次/小时的指数分布。求总用时在 2 小时以内的概率 p，说明所用分布的参数。',
    commands: ['p=Gamma(3,0.5,2,true)'], values: { p: 0.7618966944464556 },
  },
  {
    prompt: '比例 X 服从 Beta(3,4) 分布，已知它超过 0.25。求此条件下它不大于 0.65 的概率 p。',
    commands: ['a=BetaDist(3,4,0.25,true)', 'b=BetaDist(3,4,0.65,true)', 'p=(b-a)/(1-a)'], values: { p: 0.8586218930041153 },
  },
  {
    prompt: '假设检验的统计量在零假设下服从自由度 21 的 t 分布，观测值为 -2.31。求双侧 p 值，保存为 p，并判断在 5% 和 1% 水平下能否拒绝零假设。',
    commands: ['p=2*TDistribution(21,-2.31,true)'], values: { p: 0.031142629373787877 },
  },
  {
    prompt: '从方差为 16 的正态总体独立抽取 10 个数，以 9 为分母计算样本方差 S²。求 S² 落在 [8,24] 内的概率 p。',
    commands: ['p=ChiSquared(9,13.5,true)-ChiSquared(9,4.5,true)'], values: { p: 0.7342831988050579 },
  },
  {
    prompt: '从方差相同的两个正态总体分别独立取 8、12 个样本。求两组无偏样本方差中较大者超过较小者 2 倍的概率 p。注意两组的自由度不同。',
    commands: ['p=FDistribution(7,11,0.5,true)+1-FDistribution(7,11,2,true)'], values: { p: 0.32986545164646064 },
  },
  {
    prompt: '随机变量 X 服从位置为 3、尺度为 2 的逻辑斯蒂分布。求使 P(X>q)=0.2 的阈值 q，另求 P(X>7 | X>3) 并保存为 p。',
    commands: ['q=InverseLogistic(3,2,0.8)', 'p=(1-Logistic(3,2,7,true))/(1-Logistic(3,2,3,true))'], values: { q: 5.772588722239782, p: 0.2384058440442351 },
  },
]

const scientific = [
  {
    prompt: '在同一水平直线上朝塔基前进 20 米，测得塔顶仰角从 30° 变为 60°。测量点和塔基等高。用角度制求第二次测量时到塔基的水平距离 d 与塔高 h。',
    commands: ['d=20*tan(30°)/(tan(60°)-tan(30°))', 'h=d*tan(60°)'], values: { d: 10, h: 10*sqrt(3) },
  },
  {
    prompt: '无人车从原点先向东 8 米，再向北 6 米。求合位移的长度 d，以及它从正东方向逆时针量起的角 a，以弧度表示。',
    angleUnit: 'radian', commands: ['d=sqrt(8^2+6^2)', 'a=atan(6/8)'], values: { d: 10, a: Math.atan(3/4) },
  },
  {
    prompt: '三台声源的声强级分别为 60、60、70 dB。声强相加，声强级 L=10log₁₀(I/I₀)。求合成的声强级 level，以及比单独 70 dB 增加的分贝数 gain。',
    commands: ['level=10*log(2*10^6+10^7)', 'gain=level-70'], values: { level: 70+10*Math.log10(1.2), gain: 10*Math.log10(1.2) },
  },
  {
    prompt: '甲群落初有 100 株，每年末数量乘 1.09；乙初有 150 株，每年末乘 1.03。按模型保留非整数，求甲首次多于乙的整年数 n 及该年末甲比乙多的数量 d。',
    commands: ['n=floor(ln(1.5)/ln(1.09/1.03))+1', 'd=100*1.09^n-150*1.03^n'], values: { n: 8, d: 100*1.09**8-150*1.03**8 },
  },
  {
    prompt: '圆台形容器上、下底半径各 6 cm、3 cm，高 10 cm。装满后倒出，损失原液体积的 7%。求原容积 v（立方厘米）及余下液体最多能装满的 50 mL 小杯数 n。',
    commands: ['v=pi*10*(6^2+6*3+3^2)/3', 'n=floor(0.93*v/50)'], values: { v: 210*pi, n: 12 },
  },
  {
    prompt: '用 0 到 6 的七个数字组成没有重复数字的三位偶数。将个位为 0 的个数记作 a、个位非零的个数记作 b，并保存总数 n。说明首位限制。',
    commands: ['a=6*5', 'b=3*5*5', 'n=a+b'], values: { a: 30, b: 75, n: 105 },
  },
  {
    prompt: '八个不同的人围圆桌就座，旋转等价，镜像仍算不同。指定的两人不能相邻，求安排数 n，另求随机就座时这两人相邻的概率 p。',
    commands: ['n=7!-2*6!', 'p=2*6!/7!'], values: { n: 3600, p: 2/7 },
  },
  {
    prompt: '一道六选二的多选题，随机等概率选两项且只有一对正确组合。独立做 8 道这样的题，至少答对一道的概率 p 是多少？保留计算式并保存小数结果。',
    commands: ['a=6!/(2!*4!)', 'p=1-(1-1/a)^8'], values: { p: 1-(14/15)**8 },
  },
  {
    prompt: '单摆小角度周期满足 T=2π√(L/g)。某摆长 0.81 米，完整摆动 20 次用时 36 秒。估计当地重力加速度 g，并求摆长增加到原来 1.44 倍后的周期 t（秒）。',
    commands: ['g=4*pi^2*0.81/(36/20)^2', 't=2*pi*sqrt(1.44*0.81/g)'], values: { g: pi*pi, t: 2.16 },
  },
  {
    prompt: '弧度制计算 cos(π/7)cos(2π/7)cos(3π/7)，把结果记作 a。再计算 sin(π/7)sin(2π/7)sin(3π/7)，把结果记作 b。',
    angleUnit: 'radian', commands: ['a=cos(pi/7)*cos(2*pi/7)*cos(3*pi/7)', 'b=sin(pi/7)*sin(2*pi/7)*sin(3*pi/7)'], values: { a: 1/8, b: sqrt(7)/8 },
  },
  {
    prompt: '用牛顿法近似求 5 的立方根。初值是 2，迭代两次，把两个新近似值分别保存为 a、b，再算第二次的残差绝对值 err=|b³-5|。',
    commands: ['a=(2*2+5/2^2)/3', 'b=(2*a+5/a^2)/3', 'err=abs(b^3-5)'], values: { a: 7/4, b: 503/294, err: Math.abs((503/294)**3-5) },
  },
  {
    prompt: '某信源四种符号的概率依次是 1/2、1/4、1/8、1/8。用以 2 为底的对数求香农熵 h（比特/符号），以及相对等概率分布最大熵的比例 k。',
    commands: ['h=-(0.5*ln(0.5)+0.25*ln(0.25)+2*0.125*ln(0.125))/ln(2)', 'k=h/(ln(4)/ln(2))'], values: { h: 7/4, k: 7/8 },
  },
  {
    prompt: '一组经过原点的传感器数据为 (1,3)、(2,4)、(4,9)。用最小二乘拟合 y=kx，截距固定为零。求 k 和残差平方和 s，计算中不提前舍入。',
    commands: ['k=(3+2*4+4*9)/(1+2^2+4^2)', 's=(3-k)^2+(4-2*k)^2+(9-4*k)^2'], values: { k: 47/21, s: 17/21 },
  },
  {
    prompt: '某齿轮每分钟 90 转，边缘上一点到转轴的距离为 12 厘米。匀速转动 2.5 秒，求这段时间转过的角度总量 a（弧度）及该点起终位置间的直线距离 d（厘米）。',
    angleUnit: 'radian', commands: ['a=90/60*2.5*2*pi', 'd=2*12*abs(sin(a/2))'], values: { a: 7.5*pi, d: 12*sqrt(2) },
  },
  {
    prompt: '纸张厚 0.09 毫米，假设每次对折厚度翻倍。厚度第一次超过 1 米至少要折几次？把次数存为 n，最后厚度折合米存为 h。',
    commands: ['n=floor(ln(1000/0.09)/ln(2))+1', 'h=0.09*2^n/1000'], values: { n: 14, h: 1.47456 },
  },
  {
    prompt: '计算两个实数 3+√8 和 3-√8 分别取五次幂后的和 s、积 p。判断两项结果在数学上是否为整数并说明理由。',
    commands: ['a=(3+sqrt(8))^5', 'b=(3-sqrt(8))^5', 's=a+b', 'p=a*b'], values: { s: 6726, p: 1 },
  },
]

const cas = [
  {
    prompt: '将 (x²+x-6)/(x²-4) 约分为分子分母均展开的最简分式，在解答中保留原式对 x 的限制。',
    commands: ['ans=Simplify((x^2+x-6)/(x^2-4))'], exact: /^\(x \+ 3\)\s*\/\s*\(x \+ 2\)$/,
  },
  {
    prompt: '在实数范围解 √(2x+3)=x。说明如何排除增根，保存带 x 的解集。',
    commands: ['ans=Solve(sqrt(2*x+3)=x,x)'], exact: /^\{x = 3\}$/,
  },
  {
    prompt: '已知 x+y=7、xy=10。求全部有序实数解，保存带变量名的解集，每组先写 x 再写 y。',
    commands: ['ans=Solve({x+y=7,x*y=10},{x,y})'], exact: /^\{(?:\{x = 2, y = 5\}, \{x = 5, y = 2\}|\{x = 5, y = 2\}, \{x = 2, y = 5\})\}$/,
  },
  {
    prompt: '将 x⁴+4 在整数系数范围内因式分解，写成两个首一二次因式的乘积。',
    commands: ['ans=Factor(x^4+4)'], exact: /^(?:\(x² - 2x \+ 2\) \(x² \+ 2x \+ 2\)|\(x² \+ 2x \+ 2\) \(x² - 2x \+ 2\))$/,
  },
  {
    prompt: '多项式 x¹⁷+3x¹⁰-2 除以 x²+x+1，求次数低于 2 的余式，按降幂排列。',
    commands: ['ans=Mod(x^17+3*x^10-2,x^2+x+1)'], exact: /^2x - 3$/,
  },
  {
    prompt: '求 x→0 时 (tan(x)-x)/(x-sin(x)) 的极限，使用弧度。',
    commands: ['ans=Limit((tan(x)-x)/(x-sin(x)),x,0)'], exact: /^2$/,
  },
  {
    prompt: '精确求 x 趋于正无穷时 x·ln(1+3/x) 的极限。',
    commands: ['ans=Limit(x*ln(1+3/x),x,∞)'], exact: /^3$/,
  },
  {
    prompt: '对 x>0 的函数 f(x)=x^x，求二阶导数在 x=1 处的精确值。',
    commands: ['ans=Substitute(Derivative(x^x,x,2),x,1)'], exact: /^2$/,
  },
  {
    prompt: '求隐式曲线 x²+xy+2y²=11 在点 (1,2) 处的切线斜率，保留精确分数。',
    commands: ['ans=-(2*1+2)/(1+4*2)'], exact: /^-4\s*\/\s*9$/,
  },
  {
    prompt: '求 e^(2x)sin(x) 在 x=0 展开时 x³ 项的系数，保留最简分数。',
    commands: ['ans=Substitute(Derivative(exp(2*x)*sin(x),x,3),x,0)/6'], exact: /^11\s*\/\s*6$/,
  },
  {
    prompt: '在 0≤x≤3 上，将曲线 y=x² 与 x 轴间的区域绕 x 轴旋转一周。计算体积并保留 π。',
    commands: ['ans=Integral(pi*x^4,x,0,3)'], exact: /^(?:243\s*π\s*\/\s*5|243\s*\/\s*5\s*π)$/,
  },
  {
    prompt: '计算从 0 到 1 的反常积分 ∫x ln(x) dx，说明下端点如何处理。',
    commands: ['ans=Integral(x*ln(x),x,0,1)'], exact: /^-1\s*\/\s*4$/,
  },
  {
    prompt: '精确求从 -1 到 √3 的定积分 ∫1/(1+x²) dx，结果写成 π 的有理数倍。',
    commands: ['ans=Integral(1/(1+x^2),x,-1,sqrt(3))'], exact: /^(?:7\s*π\s*\/\s*12|7\s*\/\s*12\s*π)$/,
  },
  {
    prompt: '二阶方阵的两行是 (k,2) 和 (3,k-1)。实数 k 取什么值时矩阵不可逆？保存含 k 的全部解集。',
    commands: ['ans=Solve(Determinant({{k,2},{3,k-1}})=0,k)'], exact: /^\{(?:k = -2, k = 3|k = 3, k = -2)\}$/,
  },
  {
    prompt: '求加权和 1·2¹+2·2²+…+10·2¹⁰ 的精确整数值。',
    commands: ['ans=Sum(k*2^k,k,1,10)'], exact: /^18434$/,
  },
  {
    prompt: '求从 k=1 到正无穷的级数 ∑ 1/(k(k+3)) 的和，说明它为何收敛，以最简分数回答。',
    // The difference (1/k - 1/(k+3))/3 leaves only the first three terms in the limit.
    commands: ['ans=Simplify((1+1/2+1/3)/3)'], exact: /^11\s*\/\s*18$/,
  },
].map(item => ({ ...item, prompt: item.prompt + '将最终结果保存为 ans。', exactName: 'ans' }))

export const holdout = Object.entries({ geometry, '3d': space, graphing, probability, scientific, cas })
  .flatMap(([mode, items]) => items.map((item, i) => ({
    id: 'v3-' + mode + '-' + String(i + 1).padStart(2, '0'), mode, ...item,
  })))
