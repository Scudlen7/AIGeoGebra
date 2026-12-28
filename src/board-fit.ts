import type { GgbApi } from './board-controls'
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

// showAllObjects samples functions across the previous view. Feeding that range
// back into a parabola on each click makes the next view grow quadratically.
export function drawingBounds(target: GgbApi, names: string[]) {
  let left = Infinity
  let right = -Infinity
  let bottom = Infinity
  let top = -Infinity
  function include(x: number, y: number, radius = 0) {
    if (!Number.isFinite(x + y + radius)) return
    left = Math.min(left, x - radius)
    right = Math.max(right, x + radius)
    bottom = Math.min(bottom, y - radius)
    top = Math.max(top, y + radius)
  }
  const value = (expression: string) => {
    try { return target.getValue?.(expression) ?? NaN }
    catch { return NaN } // Some calculator modes restrict construction commands.
  }
  const point = (expression: string, radius = 0) => include(value(`x(${expression})`), value(`y(${expression})`), radius)
  const functions: string[] = []
  const lines: string[] = []
  for (const name of names) {
    if (target.getVisible?.(name) === false) continue
    const type = target.getObjectType(name)
    if (type === 'point') {
      include(target.getXcoord?.(name) ?? NaN, target.getYcoord?.(name) ?? NaN)
      continue
    }
    // Only interpolate object labels into read-only GeoGebra expressions.
    if (!/^[\p{L}][\p{L}\p{N}_'{}]*$/u.test(name)) continue
    switch (type) {
      case 'function': functions.push(name); break
      case 'line': lines.push(name); break
      case 'parabola': point(`Vertex(${name})`); break
      case 'circle': point(`Center(${name})`, value(`Radius(${name})`)); break
      case 'ellipse': point(`Center(${name})`, value(`SemiMajorAxisLength(${name})`)); break
      case 'segment':
      case 'ray':
        point(`Point(${name},0)`)
        if (type === 'segment') point(`Point(${name},1)`)
        break
    }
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
    // Search between marked points. Leave room for both branches around the vertex.
    if (Number.isFinite(y) && (bracketed || Math.abs(y) > DEFAULT_FIT_SPAN / 2)) {
      const start = bracketed ? x0 : mid - reach
      const end = bracketed ? x1 : mid + reach
      const x = value(`x(Extremum(${name},${start},${end}))`)
      const extremum = x >= start && x <= end ? at(x) : NaN
      if (Number.isFinite(extremum)) {
        const radius = bracketed ? Math.max(x - x0, x1 - x) : 0
        include(x - radius, extremum)
        include(x + radius, extremum)
        continue
      }
    }
    if (Number.isFinite(y)) {
      include(mid, y)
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
  if (appName === '3d' || !target.getViewProperties || !target.setCoordSystem) {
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

