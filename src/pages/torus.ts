const { PI, sin, cos, atan2, round } = Math
const degree = PI / 180
const start = -75 * degree
const cx = 358, cy = 254, scale = 82.5
const sinTilt = sin(-0.347), cosTilt = cos(-0.347)
const sinElevation = sin(0.576), cosElevation = cos(0.576)
type Vertex = [number, number, number]

function project(cu: number, su: number, cv: number, sv: number, radius = 1): Vertex {
  const distance = 2.4 + radius * cv
  const x = distance * cu, y = distance * su, z = radius * sv
  const vertical = -sinElevation * y - cosElevation * z
  return [
    cx + scale * (cosTilt * x - sinTilt * vertical),
    cy + scale * (sinTilt * x + cosTilt * vertical),
    -cosElevation * y + sinElevation * z,
  ]
}

export function torusPoint(angle: number, v = 0, radius = 1): [number, number] {
  const u = start - angle * degree
  const [x, y] = project(cos(u), sin(u), cos(v), sin(v), radius)
  return [x, y]
}

export function torusAngle(x: number, y: number, previous: number): number {
  const dx = x - cx, dy = y - cy
  const horizontal = dx * cosTilt + dy * sinTilt
  const vertical = (dx * sinTilt - dy * cosTilt) / sinElevation
  const angle = ((start - atan2(vertical, horizontal)) / degree + 720) % 360
  // Both endpoints share the same handle position. Stop at the seam instead of wrapping.
  if (Math.abs(angle - previous) > 180) return previous < 180 ? 0 : 360
  return round(angle)
}

function crossSection(count: number) {
  return Array.from({ length: count + 1 }, (_, j) => {
    const v = 2 * PI * j / count, mid = 2 * PI * (j + 0.5) / count
    return { cv: cos(v), sv: sin(v), normal: cos(mid), z: sin(mid) }
  })
}

const fullSection = crossSection(64)
const smallSection = crossSection(32)

function faceColor(x: number, y: number, z: number, normal: number, dark: boolean) {
  const facing = -cosElevation * y + sinElevation * z
  const light = -0.43 * x - 0.32 * y + 0.84 * z
  const sheen = Math.max(0, -0.38 * x - 0.65 * y + 0.66 * z) ** 12
  const shade = Math.max(0, Math.min(1, 0.44 + 0.38 * light + 0.14 * sheen + 0.08 * normal + 0.07 * facing))
  const f = dark ? 0.85 - 0.68 * shade : shade
  return `rgb(${round(10 + 234 * f * f)},${round(45 + 211 * f ** 1.65)},${round(175 + 80 * Math.min(1, f * 2.3))})`
}

export function drawTorus(canvas: HTMLCanvasElement, angle: number, dark: boolean, thumbnail = false): void {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  if (angle <= 0) return

  const section = thumbnail ? smallSection : fullSection
  const count = Math.ceil(angle / (thumbnail ? 6 : 3))
  const step = -angle * degree / count
  const ring = (u: number) => {
    const cu = cos(u), su = sin(u)
    return section.map(({ cv, sv }) => project(cu, su, cv, sv))
  }
  const faces = []
  let current = ring(start)
  for (let i = 0; i < count; i++) {
    const next = ring(start + (i + 1) * step)
    const mid = start + (i + 0.5) * step
    const cu = cos(mid), su = sin(mid)
    for (let j = 0; j < section.length - 1; j++) {
      const a = current[j], b = next[j], c = next[j + 1], d = current[j + 1]
      const { normal, z } = section[j]
      const color = faceColor(cu * normal, su * normal, z, normal, dark)
      faces.push({ a, b, c, d, color, j, depth: a[2] + b[2] + c[2] + d[2] })
    }
    current = next
  }
  // Open ends expose the inside of the tube, so keep both front and back faces.
  faces.sort((a, b) => a.depth - b.depth)
  const grid = dark ? 'rgba(143,196,255,.8)' : 'rgba(20,63,227,.78)'
  ctx.save()
  ctx.scale(canvas.width / 720, canvas.height / 520)
  for (const { a, b, c, d, color, j } of faces) {
    ctx.beginPath()
    ctx.moveTo(a[0], a[1])
    ctx.lineTo(b[0], b[1])
    ctx.lineTo(c[0], c[1])
    ctx.lineTo(d[0], d[1])
    ctx.closePath()
    ctx.fillStyle = color
    ctx.fill()
    ctx.strokeStyle = color
    ctx.lineWidth = thumbnail ? 2.6 : 0.62
    ctx.stroke()
    ctx.strokeStyle = grid
    ctx.lineWidth = thumbnail ? 3.2 : 0.82
    ctx.beginPath()
    ctx.moveTo(a[0], a[1])
    ctx.lineTo(d[0], d[1])
    ctx.moveTo(b[0], b[1])
    ctx.lineTo(c[0], c[1])
    const [p, q] = j % 2 === 0 ? [a, b] : [c, d]
    ctx.moveTo(p[0], p[1])
    ctx.lineTo(q[0], q[1])
    ctx.stroke()
  }
  ctx.restore()
}
