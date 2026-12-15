import { commandProblem, objectArguments } from './policy'
import { probabilitySelection } from './probability'
import type { AngleUnit, CalculatorMode, CommandResult, ConstructionReport, GgbObject } from './types'

type GgbListener = (...args: unknown[]) => void

type GgbApi = {
  evalCommand: (command: string) => boolean
  evalCommandCAS?: (command: string) => string
  deleteObject?: (name: string) => void
  setErrorDialogsActive: (active: boolean) => void
  getAllObjectNames?: () => string[] | ArrayLike<string>
  getObjectNumber: () => number
  getObjectName: (index: number) => string
  getObjectType: (name: string) => string
  getCommandString: (name: string, localized?: boolean) => string
  getValueString: (name: string, localized?: boolean) => string
  getValue?: (name: string) => number
  getXcoord?: (name: string) => number
  getYcoord?: (name: string) => number
  setLineStyle: (name: string, style: number) => void
  setLineThickness: (name: string, width: number) => void
  setColor: (name: string, red: number, green: number, blue: number) => void
  setCaption: (name: string, caption: string) => void
  setLabelStyle: (name: string, style: number) => void
  setLabelVisible: (name: string, visible: boolean) => void
  setAnimating: (name: string, enabled: boolean) => void
  isAnimating?: (name: string) => boolean
  startAnimation: () => void
  stopAnimation: () => void
  getVisible?: (name: string) => boolean
  reset: () => void
  setSize: (width: number, height: number) => void
  refreshViews?: () => void
  getPNGBase64?: (scale: number, transparent: boolean) => string
  exportSVG?: (callback: (svg: string) => void) => void
  remove?: () => void
  undo?: () => void
  redo?: () => void
  getViewProperties?: () => string
  setCoordSystem?: (left: number, right: number, bottom: number, top: number) => void
  showAllObjects?: () => void
  addMultiuserSelection?: (client: string, title: string, color: string, label: string, implicit: boolean) => void
  removeMultiuserSelections?: (client: string) => void
  setAxesVisible?: (xAxis: boolean, yAxis: boolean, zAxis?: boolean) => void
  setGridVisible?: (visible: boolean) => void
  getGridVisible?: () => boolean
  getXML?: () => string
  setXML?: (xml: string) => void
  setPerspective?: (perspective: string) => void
  getPerspectiveXML?: () => string
  setRounding?: (digits: string) => void
  registerAddListener?: (listener: GgbListener) => void
  unregisterAddListener?: (listener: GgbListener) => void
  registerRemoveListener?: (listener: GgbListener) => void
  unregisterRemoveListener?: (listener: GgbListener) => void
  registerUpdateListener?: (listener: GgbListener) => void
  unregisterUpdateListener?: (listener: GgbListener) => void
  registerRenameListener?: (listener: GgbListener) => void
  unregisterRenameListener?: (listener: GgbListener) => void
  registerClearListener?: (listener: GgbListener) => void
  unregisterClearListener?: (listener: GgbListener) => void
  registerStoreUndoListener?: (listener: GgbListener) => void
  unregisterStoreUndoListener?: (listener: GgbListener) => void
  registerClientListener?: (listener: GgbListener) => void
  unregisterClientListener?: (listener: GgbListener) => void
}

const SCRIPT_URL = 'https://www.geogebra.org/apps/deployggb.js'
const GEOGEBRA_CODEBASE = 'https://www.geogebra.org/apps/5.4.931.2/web3d/'
const LOAD_TIMEOUT = 30_000

export type BoardOptions = {
  appName: string
  perspective?: string
  showToolBar: boolean
  showAlgebraInput: boolean
  coordinateSystem?: boolean
}

let api: GgbApi | null = null
let activeAppName = ''
let activePerspective = ''
let mountToken = 0
let slot: HTMLDivElement | null = null
let scriptReady: Promise<void> | null = null
let restoring = false
const boardListeners = new Set<() => void>()

function loadScript() {
  if (window.GGBApplet) return Promise.resolve()
  if (!scriptReady) {
    scriptReady = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = SCRIPT_URL
      script.async = true
      function finish(error?: string) {
        window.clearTimeout(timeout)
        script.onload = null
        script.onerror = null
        scriptReady = null
        if (error) {
          script.remove()
          reject(new Error(error))
        } else {
          resolve()
        }
      }
      const timeout = window.setTimeout(() => finish('GeoGebra 脚本加载超时，请检查能否访问 geogebra.org'), LOAD_TIMEOUT)
      script.onload = () => finish(window.GGBApplet ? undefined : 'GeoGebra 脚本已加载，但没有暴露 GGBApplet')
      script.onerror = () => finish('GeoGebra 脚本加载失败')
      document.head.appendChild(script)
    })
  }
  return scriptReady
}

export function getApi() {
  return api
}

export function currentAppName() {
  return activeAppName
}

export function unmountBoard() {
  for (const stop of [...boardListeners]) stop()
  mountToken += 1
  cancelFit()
  window.clearTimeout(closeTimer)
  api?.remove?.()
  // GWT shares the first runtime iframe across applets.
  document.querySelectorAll?.<HTMLIFrameElement | HTMLScriptElement>('iframe#web3d,script[src$=".cache.js"]').forEach(node => {
    if (node instanceof HTMLIFrameElement ? node !== document.querySelector('#web3d') : node.src.startsWith(location.origin + '/')) node.remove()
  })
  api = null
  activeAppName = ''
  activePerspective = ''
  slot?.remove()
  slot = null
}

export function exportPng(scale = 2) {
  const png = api?.getPNGBase64?.(scale, true)
  return png ? 'data:image/png;base64,' + png : ''
}

export function exportSvg() {
  const target = api
  return new Promise<string>((resolve, reject) => {
    const fail = () => reject(new Error('当前画板无法导出矢量图，请使用 PNG'))
    if (!target?.exportSVG) return fail()
    const timer = window.setTimeout(fail, 8000)
    target.exportSVG(svg => {
      window.clearTimeout(timer)
      if (svg) resolve(svg)
      else fail()
    })
  })
}

export async function thumbnail() {
  try {
    if (!api?.getPNGBase64) return
    if (!readNames().length) return ''
    const image = new Image()
    image.src = exportPng(.5)
    await image.decode()
    const canvas = document.createElement('canvas')
    const scale = Math.min(320 / image.width, 200 / image.height)
    canvas.width = Math.round(image.width * scale)
    canvas.height = Math.round(image.height * scale)
    const context = canvas.getContext('2d')!
    context.fillStyle = 'white'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    const data = canvas.toDataURL('image/webp', .72)
    if (data.length <= 65536) return data
  } catch { /* A missing preview must never prevent a session save. */ }
}

export function captureBoard(): string | null {
  if (!api?.getXML) return null
  try {
    return api.getXML() || null
  } catch {
    return null
  }
}

export function restoreBoard(xml: string) {
  if (!api?.setXML) throw new Error('画板尚未就绪，无法恢复构造。')
  if (typeof xml !== 'string' || !/<geogebra\b/.test(xml) || !/<\/geogebra>\s*$/.test(xml)) {
    throw new Error('保存的画板数据不完整，无法恢复。')
  }
  restoring = true
  try {
    api.setXML(xml)
    closeDrawer()
    scheduleFit()
    api.setErrorDialogsActive(false)
    if (activePerspective) api.setPerspective?.(activePerspective)
    if (isProbabilityBoard()) api.setRounding?.('5')
  } finally {
    restoring = false
  }
}

export function onBoardChange(listener: () => void): () => void {
  const target = api
  if (!target) return () => {}
  let active = true
  const notify = () => {
    if (active && api === target && !restoring) listener()
  }
  const clientChanged: GgbListener = (event) => {
    const type = event && typeof event === 'object' ? (event as { type?: string }).type : ''
    if (type && ['viewChanged2D', 'viewChanged3D', 'dragEnd', 'undo', 'redo', 'updateStyle', 'perspectiveChange'].includes(type)) notify()
  }
  const cleared = () => {
    // GeoGebra removes update listeners when setXML/reset clears a construction.
    queueMicrotask(() => {
      if (!active || api !== target) return
      target.unregisterUpdateListener?.(notify)
      target.registerUpdateListener?.(notify)
    })
    notify()
  }
  const registrations = [
    ['registerAddListener', 'unregisterAddListener', notify],
    ['registerRemoveListener', 'unregisterRemoveListener', notify],
    ['registerUpdateListener', 'unregisterUpdateListener', notify],
    ['registerRenameListener', 'unregisterRenameListener', notify],
    ['registerClearListener', 'unregisterClearListener', cleared],
    ['registerStoreUndoListener', 'unregisterStoreUndoListener', notify],
    ['registerClientListener', 'unregisterClientListener', clientChanged],
  ] as const
  for (const [register, , callback] of registrations) target[register]?.call(target, callback)
  const stop = () => {
    if (!active) return
    active = false
    boardListeners.delete(stop)
    for (const [, unregister, callback] of registrations) target[unregister]?.call(target, callback)
  }
  boardListeners.add(stop)
  return stop
}

export function mountBoard(host: HTMLElement, options: BoardOptions): Promise<void> {
  unmountBoard()
  const token = mountToken
  const target = document.createElement('div')
  target.className = 'ggb-slot'
  target.style.width = '100%'
  target.style.height = '100%'
  target.addEventListener?.('pointerdown', cancelFit, true)
  target.addEventListener?.('wheel', cancelFit, true)
  host.appendChild(target)
  slot = target

  if (document.head?.append && !document.querySelector('meta[name="web3d::gwt:property"]')) {
    const base = document.createElement('meta')
    base.name = 'web3d::gwt:property'
    base.content = 'baseUrl=' + GEOGEBRA_CODEBASE
    document.head.append(base)
  }
  const script = loadScript()
  return new Promise((resolve, reject) => {
    let settled = false
    let timeout = 0
    const onError = (event: ErrorEvent) => {
      const url = event.target instanceof HTMLScriptElement ? event.target.src : event.filename
      if (token === mountToken && /(?:no)?cache\.js|deployggb\.js/.test(url)) {
        finish(() => reject(new Error('画板组件加载失败，请重新加载画板')))
      }
    }
    window.addEventListener?.('error', onError, true)
    const finish = (callback: () => void) => {
      if (settled) return
      settled = true
      window.clearTimeout(timeout)
      window.removeEventListener?.('error', onError, true)
      callback()
    }
    const start = () => {
      if (settled) return
      if (token !== mountToken) {
        finish(() => resolve())
        return
      }
      if (!window.GGBApplet) {
        finish(() => reject(new Error('GeoGebra 脚本已加载，但没有暴露 GGBApplet')))
        return
      }
      timeout = window.setTimeout(() => {
        if (token !== mountToken) {
          finish(() => resolve())
          return
        }
        finish(() => reject(new Error('画板加载超时，请检查能否访问 geogebra.org')))
      }, options.appName === 'cas' ? 60_000 : LOAD_TIMEOUT)
      const hostWidth = host.clientWidth || 800
      const hostHeight = host.clientHeight || 640
      // GeoGebra sizes its landscape drawer once at 2/7 of the initial width.
      // Reserve 320px including the tool rail, then resizeBoard fits the actual host.
      const narrow = options.showToolBar && hostWidth < 1120
      const applet = new window.GGBApplet(
        {
          id: `aiggb${token}`,
          appName: options.appName,
          width: narrow && hostWidth > hostHeight ? 1120 : hostWidth,
          height: hostHeight,
          showToolBar: options.showToolBar,
          showAlgebraInput: options.showAlgebraInput,
          showKeyboardOnFocus: false,
          showMenuBar: false,
          showResetIcon: false,
          enableShiftDragZoom: true,
          errorDialogsActive: false,
          language: 'zh',
          ...(options.perspective ? { perspective: options.perspective } : {}),
          // resizeBoard already sets the viewport in pixels, including after focus mode.
          disableAutoScale: true,
          appletOnLoad: function ready(loaded: GgbApi) {
            if (settled) return
            if (token !== mountToken) {
              finish(() => resolve())
              return
            }
            // The CAS engine can load after the calculator itself.
            if (options.appName === 'cas' && loaded.evalCommandCAS?.('1+1') !== '2') {
              window.setTimeout(() => ready(loaded), 100)
              return
            }
            api = loaded
            activeAppName = options.appName
            activePerspective = options.perspective ?? ''
            api.setErrorDialogsActive(false)
            if (activePerspective) api.setPerspective?.(activePerspective)
            else if (narrow && options.appName !== 'cas' && hostWidth >= 820) api.setPerspective?.('-A')
            closeDrawer()
            if (isProbabilityBoard()) api.setRounding?.('5')
            if (typeof options.coordinateSystem === 'boolean') applyCoordinateSystem(loaded, options.coordinateSystem)
            finish(() => resolve())
          },
        },
        true,
      )
      applet.setHTML5Codebase?.(GEOGEBRA_CODEBASE)
      applet.inject(target)
    }

    script
      .then(start)
      .catch((reason: unknown) => {
        if (token !== mountToken) {
          finish(() => resolve())
          return
        }
        const message = reason instanceof Error ? reason.message : 'GeoGebra 脚本加载失败'
        finish(() => reject(new Error(message)))
      })
  })
}

let closeTimer: number
let fitTimer: number

function closeDrawer() {
  window.clearTimeout(closeTimer)
  if (!['geometry', 'graphing', '3d', 'cas'].includes(activeAppName)) return
  closeTimer = window.setTimeout(() => {
    const width = slot?.parentElement?.clientWidth
    if (!width || width >= 820) return
    const panel = slot?.querySelector<HTMLElement>('.toolbar')
    if (!panel) return
    const landscape = panel.closest('.landscape')
    // Preserve the CAS input unless its side panel leaves less than 450px for drawing.
    if (activeAppName === 'cas' && (!landscape || width - panel.clientWidth >= 450)) return
    if ((landscape ? panel.clientWidth : panel.clientHeight) > 96) {
      api?.setPerspective?.('-A')
    }
  }, 350)
}

const DEFAULT_FIT_SPAN = 8

export function fitBoard(paddingRatio = .1) {
  cancelFit()
  const target = api
  if (!target || isProbabilityBoard() || activeAppName === 'scientific') return
  const names = readNames()
  if (!names.length) return
  if (activeAppName === '3d' || !target.getViewProperties || !target.setCoordSystem) {
    target.showAllObjects?.()
    return
  }
  const { width, height } = JSON.parse(target.getViewProperties())
  if (!(width > 0 && height > 0)) return
  const bounds = drawingBounds(target, names)
  if (!bounds) return target.showAllObjects?.()
  const { left, right, bottom, top, hasFunctions, needsContext } = bounds
  const margin = hasFunctions ? Math.max(.2, paddingRatio) : paddingRatio
  const units = Math.max((right - left) / width, (top - bottom) / height) * (1 + 2 * margin)
  // A single point or unmarked function needs context even when its bounds have zero area.
  const scale = !units || needsContext ? Math.max(units, DEFAULT_FIT_SPAN / Math.min(width, height)) : units
  const cx = (left + right) / 2, cy = (bottom + top) / 2
  const dx = width * scale / 2, dy = height * scale / 2
  target.setCoordSystem(cx - dx, cx + dx, cy - dy, cy + dy)
}

// showAllObjects samples functions across the previous view. Feeding that range
// back into a parabola on each click makes the next view grow quadratically.
function drawingBounds(target: GgbApi, names: string[]) {
  let left = Infinity, right = -Infinity, bottom = Infinity, top = -Infinity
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
  const x0 = left, x1 = right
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
      const a = at(mid - step), b = at(mid + step)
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

function cancelFit() {
  window.clearTimeout(fitTimer)
}

export function scheduleFit() {
  window.clearTimeout(fitTimer)
  fitTimer = window.setTimeout(() => {
    if (!slot?.matches?.(':active')) fitBoard()
  }, 120)
}

export function resizeBoard(width: number, height: number) {
  if (!api || width < 10 || height < 10) return
  api.setSize(Math.floor(width), Math.floor(height))
  closeDrawer()
  scheduleFit()
}

export function resetBoard() {
  api?.reset()
  api?.setErrorDialogsActive(false)
  if (activePerspective) api?.setPerspective?.(activePerspective)
  if (isProbabilityBoard()) api?.setRounding?.('5')
}

function applyCoordinateSystem(target: GgbApi, visible: boolean) {
  if (typeof target.setAxesVisible === 'function') target.setAxesVisible(visible, visible)
  else target.evalCommand(`ShowAxes(${visible})`)
  if (typeof target.setGridVisible === 'function') target.setGridVisible(visible)
  else target.evalCommand(`ShowGrid(${visible})`)
}

export function setCoordinateSystem(visible: boolean) {
  if (!api) return
  applyCoordinateSystem(api, visible)
}

function isProbabilityBoard() {
  return activePerspective === 'B' || activePerspective === 'B/G'
}

function syncProbabilityCalculator(commands: string[]) {
  if (!api?.getXML || !api.setXML || !isProbabilityBoard()) return
  const known = new Set(readNames())
  const selection = probabilitySelection(commands, (name) => {
    if (!known.has(name)) return null
    const value = api?.getValue?.(name)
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
  } catch {
    // A rejected calculator update leaves the commands and the previous distribution in place.
  }
}

export function setKeyboardOnFocus(enabled: boolean) {
  // The applet reads this parameter each time its math editor gets focus.
  slot?.querySelector('[data-param-showkeyboardonfocus]')?.setAttribute('data-param-showkeyboardonfocus', String(enabled))
  if (!enabled) {
    // GeoGebra listens for mousedown on its keyboard close button.
    slot?.querySelector('.closeTabbedKeyboardButton')?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
  }
}

export function highlightObjects(labels: string[], command = '') {
  const preview = 'aiggb-command'
  api?.removeMultiuserSelections?.(preview)
  if (!api?.addMultiuserSelection) return
  if (!labels.length) {
    // Reassigning an existing object produces no new labels.
    const target = assignedLabel(command) ?? command.match(/^Set\w+[([]\s*([A-Za-z][A-Za-z0-9_]*)\s*,/)?.[1]
    if (!target) return
    labels = [target]
  }
  const names = new Set(readNames())
  for (const label of labels) {
    if (names.has(label)) api.addMultiuserSelection(preview, '命令', '#016A71', label, false)
  }
}

function readNames(): string[] {
  if (!api) return []
  const raw = api.getAllObjectNames?.()
  if (raw && typeof raw === 'object' && typeof raw.length === 'number') {
    return Array.from(raw).filter((name): name is string => typeof name === 'string' && name.length > 0)
  }
  const names: string[] = []
  const count = api.getObjectNumber()
  for (let index = 0; index < count; index += 1) {
    const name = api.getObjectName(index)
    if (name) names.push(name)
  }
  return names
}

function ascii(value: string) {
  return value
    .replace(/（/g, '(')
    .replace(/）/g, ')')
    .replace(/，/g, ',')
    .replace(/：/g, ':')
}

export function listObjects(): GgbObject[] {
  if (!api) return []
  return readNames().map((name) => {
    let type = 'object'
    let command = ''
    try {
      type = api!.getObjectType(name) || type
      command = api!.getCommandString(name, false) || ''
    } catch {
      // A few internal objects do not expose a definition.
    }
    return {
      name,
      type,
      command: ascii(command),
      value: resultValue(name),
    }
  })
}

function normalizeCommand(command: string) {
  return ascii(command)
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
}

function assignedLabel(command: string) {
  return command.match(/^\s*([A-Za-z][A-Za-z0-9_]*)\s*(?:\([^)]*\))?\s*[:=]/)?.[1]
}

function diagnose(
  command: string,
  known: Set<string>,
  mode?: CalculatorMode,
  options?: { angleUnit?: AngleUnit; enforceAngle?: boolean },
): string | null {
  const unquoted = command.replace(/"(?:\\.|[^"\\])*"/g, '""')
  if (/[\u3400-\u9fff]/.test(unquoted)) {
    return '命令里含有中文。GeoGebra 这里只接受英文命令名，例如 Segment、Midpoint、Intersect。'
  }

  let depth = 0
  for (const character of unquoted) {
    if (character === '(') depth += 1
    if (character === ')') depth -= 1
    if (depth < 0) return '括号不匹配。'
  }
  if (depth !== 0) return '括号不匹配。'

  const blocked = commandProblem(mode, command, {
    angleUnit: options?.angleUnit,
    known,
    enforceAngle: options?.enforceAngle,
  })
  if (blocked) return blocked
  if (mode === 'cas') return null

  const defined = assignedLabel(command)
  const withoutCommands = unquoted.replace(/[A-Za-z][A-Za-z0-9_]*\s*(?=\()/g, '')
  const missing: string[] = []
  for (const match of withoutCommands.matchAll(/\b[A-Z]\d*\b/g)) {
    const label = match[0]
    if (label !== defined && !known.has(label) && !missing.includes(label)) missing.push(label)
  }
  for (const label of objectArguments(unquoted)) {
    if (!known.has(label) && !missing.includes(label)) missing.push(label)
  }
  if (missing.length > 0) {
    return `对象 ${missing.join('、')} 还不存在。请先创建这些对象，或改用已经在画板上的标签。`
  }
  return null
}

function resultValue(name: string) {
  try {
    // The localized string rounds coordinates and measurements to the display precision.
    const drawing = activeAppName === 'geometry' || activeAppName === 'graphing' || activeAppName === '3d'
    const raw = (drawing ? api?.getValueString(name, false) : api?.getValueString(name)) || ''
    const label = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const value = raw.replace(new RegExp(`^${label}(?:\\([^)]*\\))?\\s*=\\s*`), '').trim()
    return ascii(value) || null
  } catch {
    return null
  }
}

function drawingControl(target: GgbApi, command: string, known: Set<string>): CommandResult | null {
  const call = command.match(/^(SetLineStyle|SetLineThickness|SetColor|SetCaption|ShowLabel|StartAnimation)\s*\((.*)\)$/)
  if (!call) return null
  const [, action, args] = call
  const fail = (error: string): CommandResult => ({ command, status: 'failed', labels: [], error })
  const ok = (labels: string[]): CommandResult => ({ command, status: 'ok', labels, error: null })
  if (action === 'StartAnimation' && /^(true|false)?$/.test(args.trim())) {
    if (args.trim() === 'false') target.stopAnimation()
    else target.startAnimation()
    return ok([])
  }

  const match = args.trim().match(/^([\p{L}][\p{L}\d_]*)(?:\s*,\s*(.+))?$/u)
  if (!match) return fail(`${action} 的第一个参数应为已有对象的名称。`)
  const [, name, arg] = match
  if (!known.has(name)) return fail(`对象 ${name} 还不存在。请先创建该对象。`)
  switch (action) {
    case 'SetLineStyle':
      if (!/^[0-4]$/.test(arg)) return fail('线型参数应为 0 到 4 的整数，虚线用 2。')
      target.setLineStyle(name, Number(arg))
      break
    case 'SetLineThickness':
      if (!/^(-1|[1-9]|1[0-3])$/.test(arg)) return fail('线宽参数应为 1 到 13 的整数，恢复默认用 -1。')
      target.setLineThickness(name, Number(arg))
      break
    case 'SetColor': {
      const hex = arg?.match(/^"#([\da-f]{2})([\da-f]{2})([\da-f]{2})"$/i)
      let rgb = hex ? hex.slice(1).map(n => parseInt(n, 16)) : arg?.split(',').map(s => /^\s*\d*\.?\d+\s*$/.test(s) ? Number(s) : NaN)
      if (!hex && rgb?.every(n => n <= 1)) rgb = rgb.map(n => Math.round(n * 255))
      if (rgb?.length !== 3 || !rgb.every(n => Number.isInteger(n) && n <= 255)) return fail('颜色参数请用 "#3366FF" 或三个 RGB 分量。')
      target.setColor(name, rgb[0], rgb[1], rgb[2])
      break
    }
    case 'SetCaption':
      if (!/^"(?:\\.|[^"\\])*"$/.test(arg)) return fail('标题参数请使用双引号包围的文字。')
      target.setCaption(name, JSON.parse(arg))
      target.setLabelStyle(name, 3)
      break
    case 'ShowLabel':
    case 'StartAnimation': {
      if (arg !== undefined && arg !== 'true' && arg !== 'false') return fail(`${action} 的开关参数应为 true 或 false。`)
      const enabled = arg !== 'false'
      if (action === 'ShowLabel') target.setLabelVisible(name, enabled)
      else {
        target.setAnimating(name, enabled)
        if (enabled && target.isAnimating?.(name) === false) return fail('该对象无法播放动画，请使用 Slider 滑块或 Point(路径) 创建的动点。')
        if (enabled) target.startAnimation()
      }
      break
    }
  }
  return ok([name])
}

function runOne(
  command: string,
  known: Set<string>,
  mode?: CalculatorMode,
  options?: { angleUnit?: AngleUnit; enforceAngle?: boolean },
): CommandResult {
  if (!api) {
    return { command, status: 'failed', labels: [], error: '画板还没有准备好。' }
  }
  const problem = diagnose(command, known, mode, options)
  if (problem) return { command, status: 'failed', labels: [], error: problem }

  let accepted = false
  try {
    if (mode !== 'cas' && mode !== 'scientific' && mode !== 'probability') {
      const control = drawingControl(api, command, known)
      if (control) return control
    }
    api.setErrorDialogsActive(false)
    accepted = api.evalCommand(command) === true
  } catch (error) {
    return {
      command,
      status: 'failed',
      labels: [],
      error: error instanceof Error ? error.message : '命令执行时出现异常。',
    }
  }
  if (!accepted) {
    return {
      command,
      status: 'failed',
      labels: [],
      error: '命令未被接受。请检查英文命令名、参数顺序，以及是否引用了不存在的对象。',
    }
  }

  const labels = readNames().filter((name) => !known.has(name))
  const assigned = assignedLabel(command)
  const resultName = mode === 'cas' ? labels[0] ?? assigned : assigned
  const value = resultName ? resultValue(resultName) : null
  if (mode === 'cas' && (!value || value === '?')) {
    for (const label of labels) api.deleteObject?.(label)
    return { command, status: 'failed', labels: [], error: 'CAS 未返回有效结果，请检查算式或命令参数。' }
  }
  return {
    command,
    status: 'ok',
    labels,
    error: null,
    value,
  }
}

export function executeCommands(
  commands: string[],
  mode?: CalculatorMode,
  options?: { angleUnit?: AngleUnit; enforceAngle?: boolean },
): ConstructionReport {
  return runCommands(commands.flatMap(normalizeCommand).slice(0, 24), mode, options)
}

export function restoreCommands(
  commands: string[],
  mode?: CalculatorMode,
  options?: { angleUnit?: AngleUnit; enforceAngle?: boolean },
): ConstructionReport {
  return runCommands(commands.flatMap(normalizeCommand), mode, options)
}

function hasUndefinedValue(value: string | null | undefined) {
  if (!value) return false
  return value === '?' || /(?:^|[\s(,=])\?(?:$|[\s),])/.test(value) || /\b(?:undefined|NaN)\b/i.test(value)
}

function runCommands(
  commands: string[],
  mode?: CalculatorMode,
  options?: { angleUnit?: AngleUnit; enforceAngle?: boolean },
): ConstructionReport {
  const results: CommandResult[] = []
  let failed = false

  for (const command of commands) {
    if (failed) {
      results.push({ command, status: 'skipped', labels: [], error: null })
      continue
    }
    const result = runOne(command, new Set(readNames()), mode, options)
    results.push(result)
    if (result.status === 'failed') failed = true
  }

  if (mode === 'probability') {
    syncProbabilityCalculator(results.filter((item) => item.status === 'ok').map((item) => item.command))
  }
  const warnings = results
    .filter((item) => item.status === 'ok' && hasUndefinedValue(item.value))
    .map((item) => `对象 ${item.labels[0] || item.command} 的结果为 ${item.value}（未定义/不存在），请检查条件或命令是否正确，切勿当作有效解。`)
  return {
    results,
    objects: listObjects(),
    ...(warnings.length ? { warnings } : {}),
    hint: failed
      ? '有命令失败。请再次调用 applyCommands，只提交修正后的失败命令和尚未执行的命令，不要重复已成功的命令。'
      : warnings.length
        ? '部分对象结果为未定义（?），请先检查条件、方程或命令是否正确；若属于构造失误请修正，若数学上确实无解请明确向用户说明。'
        : mode === 'scientific' || mode === 'cas'
          ? '全部算式已成功。不要再调用工具。请用中文说明计算过程，并写出结果。'
          : mode === 'probability'
            ? '全部命令已成功。不要再调用工具。请用中文说明分布和概率，并写出结果。'
            : '请核对构造并引用画板的 value。缺少必要的测量值时先补充测量，再用中文解释图形。',
  }
}

if (import.meta.env.DEV) {
  Object.assign(window, {
    __aiggb: {
      executeCommands,
      listObjects,
      getApi: () => api,
      appName: () => activeAppName,
    },
  })
}
