import type { GgbApi } from './board-controls'
import { topLevelParts } from './policy'
import { probabilitySelection } from './probability'

export type BoardView = {
  xMin: number
  xMax: number
  yMin: number
  yMax: number
  width: number
  height: number
}

const DEFAULT_FIT_SPAN = 8
// Never interpolate arbitrary object names into GeoGebra expressions.
const OBJECT_LABEL = /^[\p{L}][\p{L}\p{N}_'{}]*$/u

function valueReader(target: GgbApi) {
  return (expression: string) => {
    try { return target.getValue?.(expression) ?? NaN }
    catch { return NaN } // Some calculator modes restrict construction commands.
  }
}

function includePath(target: GgbApi, name: string, type: string, point: (expr: string) => void) {
  // A polyline assigns an equal parameter interval to each segment, regardless of length.
  let steps = 1
  if (type === 'polyline') {
    const definition = target.getCommandString(name, false)
    steps = Math.max(1, topLevelParts(definition.slice(definition.indexOf('[') + 1, -1)).length - 1)
  } else if (type === 'circle') {
    // A tilted base circle needs bounds in its own plane, not a sphere around it.
    steps = 8
  } else if (type === 'curvecartesian') {
    // shortcut: sample bounded paths; use adaptive subdivision if narrow extrema matter.
    steps = 24
  }
  for (let i = 0; i <= steps; ++i) point(`Point(${name},${i / steps})`)
}

// Central differences give the exact stationary point of a quadratic, including xy terms.
function surfaceFocus(at: (x: number, y: number) => number) {
  const z = at(0, 0)
  const px = at(1, 0), nx = at(-1, 0), py = at(0, 1), ny = at(0, -1)
  const xx = px + nx - 2 * z, yy = py + ny - 2 * z, xy = at(1, 1) - px - py + z
  const dx = (px - nx) / 2, dy = (py - ny) / 2
  const det = xx * yy - xy * xy
  if (!Number.isFinite(det)) return
  // For a parabolic cylinder, use the closest point on the line of extrema.
  const trace = xx + yy
  const x = det ? (xy * dy - yy * dx) / det : -dx / trace
  const y = det ? (xy * dx - xx * dy) / det : -dy / trace
  if (!Number.isFinite(x + y)) return
  const height = at(x, y)
  // Reject extrapolations that disagree with the actual surface.
  const tolerance = 1e-7 * Math.max(1, Math.abs(z))
  if (Math.abs(height - z - (dx * x + dy * y) / 2) <= tolerance
    && Math.abs(at(x + 1, y) - at(x - 1, y)) <= tolerance
    && Math.abs(at(x, y + 1) - at(x, y - 1)) <= tolerance) {
    return { x, y, height, opening: det >= 0 ? Math.sign(trace) : 0 }
  }
}

function fit3D(target: GgbApi, names: string[], paddingRatio: number) {
  if (!target.setCoordSystem) return
  const value = valueReader(target)
  const low = [Infinity, Infinity, Infinity]
  const high = [-Infinity, -Infinity, -Infinity]
  function include(x: number, y: number, z: number, radius = 0) {
    if (!Number.isFinite(x + y + z + radius)) return false
    const coords = [x, y, z]
    for (let i = 0; i < 3; i++) {
      low[i] = Math.min(low[i], coords[i] - radius)
      high[i] = Math.max(high[i], coords[i] + radius)
    }
    return true
  }
  const point = (expr: string, radius = 0) => include(value(`x(${expr})`), value(`y(${expr})`), value(`z(${expr})`), radius)
  const surfaces: string[] = []
  const flats: string[] = []
  for (const name of names) {
    if (target.getVisible?.(name) === false || target.isDefined?.(name) === false) continue
    const type = target.getObjectType(name)
    if (type === 'point' || type === 'point3d') {
      include(target.getXcoord?.(name) ?? NaN, target.getYcoord?.(name) ?? NaN, target.getZcoord?.(name) ?? NaN)
      continue
    }
    if (!OBJECT_LABEL.test(name)) continue
    switch (type) {
      case 'sphere': point(`Center(${name})`, value(`Radius(${name})`)); break
      case 'surface':
        // The lateral surface exposes the apex even for cones built from literal coordinates.
        if (target.getCommandString(name, false).startsWith('Cone[')) point(`Point(${name})`)
        break
      case 'paraboliccylinder':
      case 'hyperbolicparaboloid':
      case 'paraboloid':
        // Point can return NaN for a vertex on the xy plane.
        if (!point(`Point(${name})`)) point(`ClosestPoint(${name},(0,0,0))`)
        break
      case 'vector': {
        // Unlike 2D, Point(vector,t) always returns the origin in the 3D app.
        const start = target.getXML?.(name).match(/<startPoint (?:exp="([^"]+)"|x="([^"]+)" y="([^"]+)" z="([^"]+)")/)
        const label = start?.[1]
        const x = label ? target.getXcoord?.(label) ?? 0 : Number(start?.[2] ?? 0)
        const y = label ? target.getYcoord?.(label) ?? 0 : Number(start?.[3] ?? 0)
        const z = label ? target.getZcoord?.(label) ?? 0 : Number(start?.[4] ?? 0)
        include(x, y, z)
        include(x + value(`x(${name})`), y + value(`y(${name})`), z + value(`z(${name})`))
        break
      }
      case 'circle':
      case 'segment':
      case 'polyline':
      case 'curvecartesian': includePath(target, name, type, point); break
      case 'line':
      case 'plane': flats.push(name); break
      case 'multivariablefunction': surfaces.push(name); break
    }
  }
  const center = () => low.map((min, i) => min === Infinity ? 0 : (min + high[i]) / 2)
  const reference = center()
  for (const name of flats) point(`ClosestPoint(${name},(${reference}))`)
  for (const name of surfaces) {
    const at = (x: number, y: number) => value(`${name}(${x},${y})`)
    const focus = surfaceFocus(at)
    if (focus) {
      const { x, y, height, opening } = focus
      const unmarked = low[0] === Infinity
      include(x, y, height)
      if (unmarked) include(x, y, height + opening * DEFAULT_FIT_SPAN / 2)
      // Show both sides of a bowl even when the path occupies just one side.
      if (surfaces.length === 1) {
        const dx = Math.max(x - low[0], high[0] - x), dy = Math.max(y - low[1], high[1] - y)
        include(x - dx, y - dy, height)
        include(x + dx, y + dy, height)
      }
    } else if (low[0] === Infinity) {
      const height = at(0, 0)
      include(0, 0, Number.isFinite(height) ? height : 0)
    }
  }
  if (low[0] === Infinity) return
  const [x, y, z] = center()
  const span = Math.max(...high.map((max, i) => max - low[i]))
  const half = Math.max(!span || surfaces.length ? DEFAULT_FIT_SPAN : 0, span * (1 + 2 * paddingRatio)) / 2
  if (Number.isFinite(half)) target.setCoordSystem(x - half, x + half, y - half, y + half, z - half, z + half, false)
}

// showAllObjects samples functions across the previous view. Feeding that range
// back into a parabola on each click makes the next view grow quadratically.
function drawingBounds(target: GgbApi, names: string[]) {
  let left = Infinity
  let right = -Infinity
  let bottom = Infinity
  let top = -Infinity
  function include(x: number, y: number) {
    if (!Number.isFinite(x + y)) return
    left = Math.min(left, x)
    right = Math.max(right, x)
    bottom = Math.min(bottom, y)
    top = Math.max(top, y)
  }
  const value = valueReader(target)
  const point = (expression: string) => include(value(`x(${expression})`), value(`y(${expression})`))
  const functions: string[] = []
  const lines: string[] = []
  for (const name of names) {
    if (target.getVisible?.(name) === false || target.isDefined?.(name) === false) continue
    const type = target.getObjectType(name)
    if (type === 'point') {
      include(target.getXcoord?.(name) ?? NaN, target.getYcoord?.(name) ?? NaN)
      continue
    }
    if (!OBJECT_LABEL.test(name)) continue
    switch (type) {
      case 'function': functions.push(name); break
      case 'line': lines.push(name); break
      // Graphing silently returns zero for Center, Radius and Vertex. Point works in both apps.
      case 'parabola': point(`Point(${name},0.5)`); break
      case 'hyperbola':
        point(`Point(${name},0.25)`)
        point(`Point(${name},0.75)`)
        break
      case 'circle':
      case 'ellipse': includeConic(name); break
      case 'inequality': {
        // Only use numeric xy arithmetic for a boundary, never commands or references.
        const region = target.getValueString(name, false).split(':').at(-1)?.trim() ?? ''
        if (region.length <= 256 && /^[xy²\d .()+*/-]+[<>≤≥][xy²\d .()+*/-]+$/.test(region)) {
          includeConic(region.replace(/[<>≤≥]/, '='))
        } else point(`PointIn(${name})`)
        break
      }
      case 'implicitpoly': point(`Intersect(${name},xAxis)`); break
      case 'ray': point(`Point(${name},0)`); break
      case 'vector':
      case 'segment':
      case 'polyline':
      case 'curvecartesian': includePath(target, name, type, point); break
    }
  }
  function includeConic(path: string) {
    const at = (t: number) => [value(`x(Point(${path},${t}))`), value(`y(Point(${path},${t}))`)]
    const [x0, y0] = at(0), [x1, y1] = at(0.5)
    const [x2, y2] = at(0.25), [x3, y3] = at(0.75)
    // Hyperbolas repeat the same fallback point at both infinite ends.
    if (x0 === x1 && y0 === y1) {
      include(x2, y2)
      include(x3, y3)
    } else if (Math.hypot(x0 + x1 - x2 - x3, y0 + y1 - y2 - y3) < 1e-7) {
      const x = (x0 + x1) / 2, y = (y0 + y1) / 2
      const dx = Math.hypot(x0 - x, x2 - x), dy = Math.hypot(y0 - y, y2 - y)
      include(x - dx, y - dy)
      include(x + dx, y + dy)
    } else include(x1, y1)
  }
  const x0 = left
  const x1 = right
  const mid = left === Infinity ? 0 : (left + right) / 2
  for (const name of lines) {
    // The graphing calculator supports Intersect but not ClosestPoint.
    const y = value(`${name}(${mid})`)
    if (Number.isFinite(y)) include(mid, y)
    else include(value(`x(Intersect(${name},xAxis))`), bottom === Infinity ? 0 : (bottom + top) / 2)
  }
  const bracketed = x0 < x1
  const reach = DEFAULT_FIT_SPAN * 8
  for (const name of functions) {
    const at = (x: number) => value(`${name}(${x})`)
    const y = at(mid)
    if (Number.isFinite(y)) {
      const a = at(mid - 1), b = at(mid + 1)
      // Recover a translated quadratic without searching an unbounded interval.
      const curvature = a + b - 2 * y
      const x = mid + (a - b) / (2 * curvature)
      const vertex = Number.isFinite(x) ? at(x) : NaN
      const tolerance = 1e-7 * Math.max(1, Math.abs(y))
      if (Math.abs(vertex - y + curvature * (x - mid) ** 2 / 2) <= tolerance
        && Math.abs(at(x - 1) - at(x + 1)) <= tolerance) {
        const radius = bracketed ? Math.max(x - x0, x1 - x) : 0
        include(x - radius, vertex)
        include(x + radius, vertex)
        continue
      }
      if (Math.abs(y) > DEFAULT_FIT_SPAN * Math.max(1, Math.abs(a), Math.abs(b))) {
        include(mid - 1, a)
        include(mid + 1, b)
        continue
      }
      if (bracketed) {
        const extremum = value(`x(Extremum(${name},${x0},${x1}))`)
        if (extremum >= x0 && extremum <= x1) {
          const height = at(extremum)
          // Numeric searches can converge to a pole between the marks.
          if (Number.isFinite(height) && Math.abs(height - y) <= DEFAULT_FIT_SPAN * Math.max(1, top - bottom)) {
            include(extremum, height)
            continue
          }
        }
      }
      include(mid, y)
      continue
    }
    const root = value(`x(Intersect(${name},xAxis))`)
    if (Number.isFinite(root) && Math.abs(at(root)) < 1e-6) {
      include(root, 0)
      continue
    }
    // Skip poles and gaps in the domain without using the current zoom.
    for (let step = 1; step <= reach; step *= 2) {
      const a = at(mid - step)
      const b = at(mid + step)
      include(mid - step, a)
      include(mid + step, b)
      if (Number.isFinite(a) || Number.isFinite(b)) break
    }
  }
  if (left === Infinity) {
    if (!functions.length && !lines.length) return
    include(0, 0)
  }
  const hasFunctions = functions.length > 0
  return { left, right, bottom, top, hasFunctions, needsContext: hasFunctions && !bracketed }
}

export function fitBoardView(target: GgbApi, appName: string, names: string[], paddingRatio = 0.1) {
  if (!names.length) return
  if (appName === '3d') return fit3D(target, names, paddingRatio)
  if (!target.getViewProperties || !target.setCoordSystem) {
    target.showAllObjects?.()
    return
  }
  const { width, height } = JSON.parse(target.getViewProperties())
  if (!(width > 0 && height > 0)) return
  const bounds = drawingBounds(target, names)
  if (!bounds) {
    target.showAllObjects?.()
    return
  }
  const { left, right, bottom, top, hasFunctions, needsContext } = bounds
  const margin = hasFunctions ? Math.max(0.2, paddingRatio) : paddingRatio
  const units = Math.max((right - left) / width, (top - bottom) / height) * (1 + 2 * margin)
  // A single point or unmarked function needs context even when its bounds have zero area.
  const scale = !units || needsContext ? Math.max(units, DEFAULT_FIT_SPAN / Math.min(width, height)) : units
  const cx = (left + right) / 2
  const cy = (bottom + top) / 2
  const dx = width * scale / 2
  const dy = height * scale / 2
  target.setCoordSystem(cx - dx, cx + dx, cy - dy, cy + dy)
}

export function getViewBounds(target: GgbApi | null): BoardView | null {
  if (!target?.getViewProperties) return null
  try {
    const raw = JSON.parse(target.getViewProperties()) as Record<string, unknown>
    const width = Number(raw.width)
    const height = Number(raw.height)
    const xMin = Number(raw.xMin)
    const yMin = Number(raw.yMin)
    const invXscale = Number(raw.invXscale)
    const invYscale = Number(raw.invYscale)
    if (![width, height, xMin, yMin, invXscale, invYscale].every(Number.isFinite) || width <= 0 || height <= 0) {
      return null
    }
    return {
      xMin,
      xMax: xMin + width * invXscale,
      yMin,
      yMax: yMin + height * invYscale,
      width,
      height,
    }
  } catch {
    return null
  }
}

export function setViewBounds(
  target: GgbApi | null,
  bounds: { xMin: number; xMax: number; yMin: number; yMax: number },
): boolean {
  if (!target?.setCoordSystem) return false
  const { xMin, xMax, yMin, yMax } = bounds
  if (![xMin, xMax, yMin, yMax].every(Number.isFinite) || xMax <= xMin || yMax <= yMin) return false
  target.setCoordSystem(xMin, xMax, yMin, yMax)
  return true
}

export function syncProbabilityXml(
  api: GgbApi | null,
  activePerspective: string,
  commands: string[],
  readNames: () => string[],
) {
  if (!api?.getXML || !api.setXML) return
  const known = new Set(readNames())
  const selection = probabilitySelection(commands, (name) => {
    if (!known.has(name)) return null
    const value = api.getValue?.(name)
    return typeof value === 'number' && Number.isFinite(value) ? value : null
  })
  if (!selection) return
  try {
    const xml = api.getXML()
    if (!/<probabilityCalculator\b/.test(xml)) return
    let next = xml.replace(
      /<distribution\b[^>]*\/>/,
      `<distribution type="${selection.type}" isCumulative="${selection.cumulative}" isOverlayActive="false" parameters="${selection.parameters}"/>`,
    )
    if (selection.interval) {
      next = next.replace(
        /<interval\b[^>]*\/>/,
        `<interval mode="${selection.interval.mode}" low="${selection.interval.low}" high="${selection.interval.high}"/>`,
      )
    }
    if (next !== xml) {
      api.setXML(next)
      if (activePerspective) api.setPerspective?.(activePerspective)
      api.setRounding?.('5')
    }
  } catch { /* Leave commands and the previous distribution in place on failure. */ }
}

export async function renderBoardThumbnail(api: GgbApi | null, names: string[], exportPng: (scale?: number) => string) {
  try {
    if (!api?.getPNGBase64) return
    if (!names.length) return ''
    const image = new Image()
    image.src = exportPng(0.5)
    await image.decode()
    const canvas = document.createElement('canvas')
    const scale = Math.min(320 / image.width, 200 / image.height)
    canvas.width = Math.round(image.width * scale)
    canvas.height = Math.round(image.height * scale)
    const context = canvas.getContext('2d')!
    context.fillStyle = 'white'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    const data = canvas.toDataURL('image/webp', 0.72)
    if (data.length <= 65536) return data
  } catch { /* A missing preview must never prevent a session save. */ }
}

