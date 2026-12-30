import type { CommandResult } from './types'

export type GgbListener = (...args: unknown[]) => void

export type GgbApi = {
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
  getZcoord?: (name: string) => number
  setLineStyle: (name: string, style: number) => void
  setLineThickness: (name: string, width: number) => void
  setColor: (name: string, red: number, green: number, blue: number) => void
  setFilling?: (name: string, filling: number) => void
  setPointSize?: (name: string, size: number) => void
  setCaption: (name: string, caption: string) => void
  setLabelStyle: (name: string, style: number) => void
  setLabelVisible: (name: string, visible: boolean) => void
  setAnimating: (name: string, enabled: boolean) => void
  isAnimating?: (name: string) => boolean
  startAnimation: () => void
  stopAnimation: () => void
  getVisible?: (name: string) => boolean
  isDefined?: (name: string) => boolean
  reset: () => void
  newConstruction?: () => void
  setSize: (width: number, height: number) => void
  refreshViews?: () => void
  getPNGBase64?: (scale: number, transparent: boolean) => string
  exportSVG?: (callback: (svg: string) => void) => void
  remove?: () => void
  undo?: () => void
  redo?: () => void
  getViewProperties?: () => string
  setCoordSystem?: (left: number, right: number, bottom: number, top: number, zMin?: number, zMax?: number, yVertical?: boolean) => void
  showAllObjects?: () => void
  addMultiuserSelection?: (client: string, title: string, color: string, label: string, implicit: boolean) => void
  removeMultiuserSelections?: (client: string) => void
  setAxesVisible?: (xAxis: boolean, yAxis: boolean, zAxis?: boolean) => void
  setGridVisible?: (visible: boolean) => void
  getGridVisible?: () => boolean
  getXML?: (name?: string) => string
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

const NAMED_COLORS: Record<string, [number, number, number]> = {
  red: [220, 38, 38],
  blue: [37, 99, 235],
  green: [22, 163, 74],
  orange: [234, 88, 12],
  purple: [147, 51, 234],
  black: [17, 24, 39],
  gray: [107, 114, 128],
  grey: [107, 114, 128],
  white: [255, 255, 255],
  yellow: [202, 138, 4],
  cyan: [8, 145, 178],
  magenta: [192, 38, 211],
  teal: [13, 148, 136],
  brown: [146, 64, 14],
  pink: [219, 39, 119],
}

function parseColorArg(arg: string | undefined): [number, number, number] | null {
  if (!arg) return null
  const trimmed = arg.trim()
  const hex6 = trimmed.match(/^"#([\da-f]{2})([\da-f]{2})([\da-f]{2})"$/i)
  if (hex6) return [parseInt(hex6[1], 16), parseInt(hex6[2], 16), parseInt(hex6[3], 16)]
  const hex3 = trimmed.match(/^"#([\da-f])([\da-f])([\da-f])"$/i)
  if (hex3) return [parseInt(hex3[1] + hex3[1], 16), parseInt(hex3[2] + hex3[2], 16), parseInt(hex3[3] + hex3[3], 16)]
  const namedKey = trimmed.replace(/^"|"$/g, '').toLowerCase()
  if (/^"?[a-z]+"?$/i.test(trimmed) && Object.hasOwn(NAMED_COLORS, namedKey)) return NAMED_COLORS[namedKey]
  let rgb = trimmed.split(',').map((s) => (/^\s*\d*\.?\d+\s*$/.test(s) ? Number(s) : NaN))
  if (rgb.length === 3 && rgb.every((n) => n >= 0 && n <= 1)) rgb = rgb.map((n) => Math.round(n * 255))
  if (rgb.length === 3 && rgb.every((n) => Number.isInteger(n) && n >= 0 && n <= 255)) {
    return [rgb[0], rgb[1], rgb[2]]
  }
  return null
}

export function drawingControl(target: GgbApi, command: string, known: Set<string>): CommandResult | null {
  const call = command.match(/^(SetLineStyle|SetLineThickness|SetColor|SetFilling|SetPointSize|SetCaption|ShowLabel|StartAnimation|Delete)\s*\((.*)\)$/)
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
    case 'Delete':
      if (!target.deleteObject) return null
      target.deleteObject(name)
      break
    case 'SetLineStyle':
      if (!arg || !/^[0-4]$/.test(arg)) return fail('线型参数应为 0 到 4 的整数，虚线用 2。')
      target.setLineStyle(name, Number(arg))
      break
    case 'SetLineThickness':
      if (!arg || !/^(-1|[1-9]|1[0-3])$/.test(arg)) return fail('线宽参数应为 1 到 13 的整数，恢复默认用 -1。')
      target.setLineThickness(name, Number(arg))
      break
    case 'SetFilling': {
      const value = arg && /^\d*\.?\d+$/.test(arg.trim()) ? Number(arg.trim()) : NaN
      if (!Number.isFinite(value) || value < 0 || value > 1) return fail('填充透明度参数应为 0 到 1 之间的数字。')
      target.setFilling?.(name, value)
      break
    }
    case 'SetPointSize': {
      const trimmed = arg?.trim() ?? ''
      if (!/^[1-9]$/.test(trimmed)) return fail('点大小参数应为 1 到 9 的整数。')
      target.setPointSize?.(name, Number(trimmed))
      break
    }
    case 'SetColor': {
      const rgb = parseColorArg(arg)
      if (!rgb) return fail('颜色参数请用 "#3366FF"、"#36f"、常见英文颜色名或三个 RGB 分量。')
      target.setColor(name, rgb[0], rgb[1], rgb[2])
      break
    }
    case 'SetCaption':
      if (!arg || !/^"(?:\\.|[^"\\])*"$/.test(arg)) return fail('标题参数请使用双引号包围的文字。')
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
