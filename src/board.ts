import type { GgbApi, GgbListener } from './board-controls'
import { ascii, assignedLabel, normalizeCommand, resultValue, runCommandsBatch } from './board-exec'
import { fitBoardView, getViewBounds, renderBoardThumbnail, setViewBounds, syncProbabilityXml, type BoardView } from './board-fit'
import { cleanCasSnapshot } from './session'
import type { AngleUnit, CalculatorMode, ConstructionReport, GgbObject } from './types'

export type { BoardView }

const SCRIPT_URL = 'https://www.geogebra.org/apps/deployggb.js'
const GEOGEBRA_CODEBASE = 'https://www.geogebra.org/apps/5.4.931.2/web3d/'
const SCRIPT_TIMEOUT = 30_000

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
let closeTimer: number
let fitTimer: number
const boardListeners = new Set<() => void>()

function loadScript(canRetry = true): Promise<void> {
  if (window.GGBApplet) return Promise.resolve()
  if (!scriptReady) {
    scriptReady = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = SCRIPT_URL
      script.async = true
      function finish(error?: string, retry = false) {
        window.clearTimeout(timeout)
        script.onload = null
        script.onerror = null
        scriptReady = null
        if (error) {
          script.remove()
          if (retry) resolve(loadScript(false))
          else reject(new Error(error))
        } else {
          resolve()
        }
      }
      const timeout = window.setTimeout(() => finish('GeoGebra 脚本加载超时，请检查能否访问 geogebra.org'), SCRIPT_TIMEOUT)
      script.onload = () => finish(window.GGBApplet ? undefined : 'GeoGebra 脚本已加载，但没有暴露 GGBApplet')
      script.onerror = () => finish('GeoGebra 脚本加载失败', canRetry)
      document.head.appendChild(script)
    })
  }
  return scriptReady
}

export function getApi() {
  return api
}

export function unmountBoard() {
  for (const stop of [...boardListeners]) stop()
  mountToken += 1
  cancelFit()
  window.clearTimeout(closeTimer)
  const previous = api
  // The GWT drawer animation reads the applet on its final frame, even after DOM detachment.
  if (previous?.remove && slot?.querySelector?.('.toolbar')) {
    window.setTimeout(() => requestAnimationFrame(() => previous.remove?.()), 350)
  } else previous?.remove?.()
  // GWT shares the first runtime iframe across applets.
  document.querySelectorAll?.<HTMLIFrameElement | HTMLScriptElement>('iframe#web3d,script[src$=".cache.js"]').forEach((node) => {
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
    target.exportSVG((svg) => {
      window.clearTimeout(timer)
      if (svg) resolve(svg)
      else fail()
    })
  })
}

export function thumbnail() {
  return renderBoardThumbnail(api, isProbabilityBoard() ? readNames() : [...visibleObjectNames()], exportPng)
}

export function captureBoard(): string | null {
  if (!api?.getXML) return null
  try {
    const xml = api.getXML()
    return xml ? cleanCasSnapshot(xml) : null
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
    api.setXML(cleanCasSnapshot(xml))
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
    const finish = (callback: () => void) => {
      if (settled) return
      settled = true
      window.clearTimeout(timeout)
      window.removeEventListener?.('error', onError, true)
      callback()
    }
    const start = () => {
      if (settled) return
      if (token !== mountToken) return finish(() => resolve())
      if (!window.GGBApplet) return finish(() => reject(new Error('GeoGebra 脚本已加载，但没有暴露 GGBApplet')))
      // Let the bootstrap script handle its own retry before watching applet resources.
      window.addEventListener?.('error', onError, true)
      const warmTimeout = options.appName === 'cas' || options.appName === '3d' ? 60_000 : 30_000
      const onTimeout = () => {
        if (token !== mountToken) return finish(() => resolve())
        finish(() => reject(new Error('画板加载超时，请检查能否访问 geogebra.org')))
      }
      let waitingForCas = false
      timeout = window.setTimeout(onTimeout, document.querySelector('iframe#web3d') ? warmTimeout : 90_000)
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
          disableAutoScale: true,
          appletOnLoad: function ready(loaded: GgbApi) {
            if (settled) return
            if (token !== mountToken) return finish(() => resolve())
            if (options.appName === 'cas' && loaded.evalCommandCAS?.('1+1') !== '2') {
              // A separate 10 MB engine can take six minutes on a 30 KB/s connection.
              if (!waitingForCas) {
                waitingForCas = true
                window.clearTimeout(timeout)
                timeout = window.setTimeout(onTimeout, 7 * 60_000)
              }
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

    script.then(start).catch((reason: unknown) => {
      if (token !== mountToken) return finish(() => resolve())
      finish(() => reject(new Error(reason instanceof Error ? reason.message : 'GeoGebra 脚本加载失败')))
    })
  })
}

function closeDrawer(maxWidth = 820) {
  window.clearTimeout(closeTimer)
  if (!['geometry', 'graphing', '3d', 'cas'].includes(activeAppName)) return
  closeTimer = window.setTimeout(() => {
    const width = slot?.parentElement?.clientWidth
    if (!width || width >= maxWidth) return
    const panel = slot?.querySelector<HTMLElement>('.toolbar')
    if (!panel) return
    const landscape = panel.closest('.landscape')
    if (activeAppName === 'cas' && (!landscape || width - panel.clientWidth >= 450)) return
    if ((landscape ? panel.clientWidth : panel.clientHeight) > 96) api?.setPerspective?.('-A')
  }, 350)
}

function cancelFit() {
  window.clearTimeout(fitTimer)
}

export function fitBoard(paddingRatio = 0.1) {
  cancelFit()
  if (!api || isProbabilityBoard() || activeAppName === 'scientific') return
  fitBoardView(api, activeAppName, readNames(), paddingRatio)
}

export function getBoardView(): BoardView | null {
  if (activeAppName === '3d' || isProbabilityBoard() || activeAppName === 'scientific') return null
  return getViewBounds(api)
}

export function setBoardView(bounds: { xMin: number; xMax: number; yMin: number; yMax: number }): boolean {
  if (activeAppName === '3d' || isProbabilityBoard() || activeAppName === 'scientific') return false
  cancelFit()
  return setViewBounds(api, bounds)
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
  cancelFit()
  // reset() clears the 3D object list but leaves the old WebGL meshes in exports.
  if (activeAppName === '3d' && api?.newConstruction) {
    api.newConstruction()
    closeDrawer(1120)
  } else api?.reset()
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
  if (api) applyCoordinateSystem(api, visible)
}

function isProbabilityBoard() {
  return activePerspective === 'B' || activePerspective === 'B/G'
}

function syncProbabilityCalculator(commands: string[]) {
  if (isProbabilityBoard()) syncProbabilityXml(api, activePerspective, commands, readNames)
}

export function setKeyboardOnFocus(enabled: boolean) {
  slot?.querySelector('[data-param-showkeyboardonfocus]')?.setAttribute('data-param-showkeyboardonfocus', String(enabled))
  if (!enabled) {
    slot?.querySelector('.closeTabbedKeyboardButton')?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
  }
}

export function visibleObjectNames() {
  if (!api || isProbabilityBoard() || activeAppName === 'scientific') return new Set<string>()
  return new Set(readNames().filter(name => api?.getVisible?.(name) !== false && api?.isDefined?.(name) !== false))
}

export function commandTargets(labels: string[], command: string) {
  if (labels.length) return labels
  const target = assignedLabel(command) ?? command.match(/^Set\w+[([]\s*([A-Za-z][A-Za-z0-9_]*)\s*,/)?.[1]
  return target ? [target] : []
}

export function highlightObjects(labels: string[], command = '') {
  const preview = 'aiggb-command'
  api?.removeMultiuserSelections?.(preview)
  if (!api?.addMultiuserSelection || (!labels.length && !command)) return
  const names = visibleObjectNames()
  for (const label of commandTargets(labels, command)) {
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

export function deleteObjects(names: string[]): { deleted: string[]; missing: string[] } {
  if (!api) return { deleted: [], missing: [...names] }
  const initial = new Set(readNames())
  const deleted: string[] = []
  const missing: string[] = []
  const seen = new Set<string>()
  for (const raw of names) {
    const name = raw.trim()
    if (!name || seen.has(name)) continue
    seen.add(name)
    const current = new Set(readNames())
    if (!current.has(name)) {
      if (initial.has(name)) deleted.push(name)
      else missing.push(name)
      continue
    }
    try {
      if (api.deleteObject) api.deleteObject(name)
      else api.evalCommand(`Delete(${name})`)
      if (!readNames().includes(name)) deleted.push(name)
      else missing.push(name)
    } catch {
      missing.push(name)
    }
  }
  return { deleted, missing }
}

export function listObjects(): GgbObject[] {
  if (!api) return []
  return readNames().map((name) => {
    let type = 'object'
    let command = ''
    try {
      type = api!.getObjectType(name) || type
      command = api!.getCommandString(name, false) || ''
    } catch { /* Internal objects may not expose a definition. */ }
    return {
      name,
      type,
      command: ascii(command),
      value: resultValue(api, activeAppName, name),
    }
  })
}

export function executeCommands(
  commands: string[],
  mode?: CalculatorMode,
  options?: { angleUnit?: AngleUnit; enforceAngle?: boolean },
): ConstructionReport {
  return runCommandsBatch(api, activeAppName, commands.flatMap(normalizeCommand).slice(0, 24), readNames, listObjects, syncProbabilityCalculator, mode, options)
}

export function restoreCommands(
  commands: string[],
  mode?: CalculatorMode,
  options?: { angleUnit?: AngleUnit; enforceAngle?: boolean },
): ConstructionReport {
  return runCommandsBatch(api, activeAppName, commands.flatMap(normalizeCommand), readNames, listObjects, syncProbabilityCalculator, mode, options)
}

if (import.meta.env.DEV) {
  Object.assign(window, {
    __aiggb: { executeCommands, listObjects, deleteObjects, getBoardView, setBoardView, getApi: () => api, appName: () => activeAppName },
  })
}
