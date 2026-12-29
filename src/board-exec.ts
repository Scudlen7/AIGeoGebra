import { drawingControl, type GgbApi } from './board-controls'
import { commandProblem, objectArguments } from './policy'
import type { AngleUnit, CalculatorMode, CommandResult, ConstructionReport, GgbObject } from './types'

const mathReplacements: Record<string, string> = {
  '＝': '=',
  '＋': '+',
  '－': '-',
  '×': '*',
  '÷': '/',
  'π': 'pi',
  '（': '(',
  '）': ')',
  '，': ',',
  '：': ':',
}

export function ascii(value: string) {
  return value
    .replace(/（/g, '(')
    .replace(/）/g, ')')
    .replace(/，/g, ',')
    .replace(/：/g, ':')
}

function normalizeMath(value: string) {
  let out = ''
  let inString = false
  let escaped = false
  for (let i = 0; i < value.length; i += 1) {
    const ch = value[i]
    if (inString) {
      out += ch
      if (escaped) escaped = false
      else if (ch === '\\') escaped = true
      else if (ch === '"') inString = false
      continue
    }
    if (ch === '"') {
      inString = true
      out += ch
      continue
    }
    out += mathReplacements[ch] ?? ch
  }
  return out
}

export function normalizeCommand(command: string) {
  return normalizeMath(command)
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
}

export function assignedLabel(command: string) {
  return command.match(/^\s*([A-Za-z][A-Za-z0-9_]*)\s*(?:\([^)]*\))?\s*[:=]/)?.[1]
}

function diagnose(
  api: GgbApi,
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
    isNumeric: label => safeObjectType(api, label) === 'numeric',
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

export function resultValue(api: GgbApi | null, appName: string, name: string) {
  try {
    // The localized string rounds coordinates and measurements to the display precision.
    const drawing = appName === 'geometry' || appName === 'graphing' || appName === '3d'
    const raw = (drawing ? api?.getValueString(name, false) : api?.getValueString(name)) || ''
    const label = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const value = raw.replace(new RegExp(`^${label}(?:\\([^)]*\\))?\\s*=\\s*`), '').trim()
    return ascii(value) || null
  } catch {
    return null
  }
}

export function hasUndefinedValue(value: string | null | undefined) {
  if (!value) return false
  return value === '?' || /(?:^|[\s(,=])\?(?:$|[\s),])/.test(value) || /\b(?:undefined|NaN)\b/i.test(value)
}

function safeObjectType(api: GgbApi | null, name: string): string | null {
  try {
    return api?.getObjectType(name) || null
  } catch {
    return null
  }
}

const GRAPHING_RESTRICTED = /\b(Distance|Segment|Polygon|Angle|Area|Circle|Line|Ray|Midpoint|Tangent)\s*\(/i

function graphingEvalHint(command: string): string | null {
  const unquoted = command.replace(/"(?:\\.|[^"\\])*"/g, '""')
  const match = unquoted.match(GRAPHING_RESTRICTED)
  if (!match || match.index === undefined) return null
  const name = match[1].toLowerCase()
  const simpleArgs = unquoted.slice(match.index + match[0].length).match(/^([^()]*)\)/)?.[1] ?? ''
  const args = simpleArgs.split(',').map((s) => s.trim()).filter(Boolean)
  const a = args[0] || 'A'
  const b = args[1] || 'B'
  const hints: Record<string, string> = {
    distance: `官方绘图计算器禁用 Distance，请改用代数公式 sqrt((x(${a})-x(${b}))^2 + (y(${a})-y(${b}))^2) 或 abs(${a}-${b})，或切换到几何模式。`,
    segment: `官方绘图计算器禁用 Segment，请改用参数曲线 Curve((1-t)*x(${a})+t*x(${b}),(1-t)*y(${a})+t*y(${b}),t,0,1) 连接两点，或切换到几何模式。`,
    midpoint: `官方绘图计算器禁用 Midpoint，请改用 (${a}+${b})/2 计算中点，或切换到几何模式。`,
    circle: '官方绘图计算器禁用 Circle，请改用圆方程 (x-h)^2+(y-k)^2=r^2，或切换到几何模式。',
    line: '官方绘图计算器禁用 Line，请改用直线方程或参数曲线 Curve(...)，或切换到几何模式。',
    ray: `官方绘图计算器禁用 Ray，请改用参数曲线 Curve(x(${a})+t*(x(${b})-x(${a})),y(${a})+t*(y(${b})-y(${a})),t,0,10)，或切换到几何模式。`,
    polygon: '官方绘图计算器禁用 Polygon，请改用多条参数曲线 Curve((1-t)*x(A)+t*x(B),(1-t)*y(A)+t*y(B),t,0,1) 描边，或切换到几何模式。',
    angle: '官方绘图计算器禁用 Angle，请改用向量点积与 acos(...) 计算夹角，或切换到几何模式。',
    area: '官方绘图计算器禁用 Area，请改用定积分 Integral(...) 或坐标面积公式计算，或切换到几何模式。',
    tangent: "官方绘图计算器禁用 Tangent，请改用切线方程 y = f'(x0)*(x-x0)+f(x0)，或切换到几何模式。",
  }
  return hints[name] ?? null
}

function isDeleteCommand(command: string) {
  return /^\s*Delete\s*\(/i.test(command)
}

function runOne(
  api: GgbApi | null,
  appName: string,
  command: string,
  known: Set<string>,
  readNames: () => string[],
  mode?: CalculatorMode,
  options?: { angleUnit?: AngleUnit; enforceAngle?: boolean },
): { result: CommandResult; warnings: string[]; hasUndefined: boolean; hasCascade: boolean } {
  const fail = (error: string) => ({
    result: { command, status: 'failed' as const, labels: [], error },
    warnings: [],
    hasUndefined: false,
    hasCascade: false,
  })
  if (!api) return fail('画板还没有准备好。')
  const problem = diagnose(api, command, known, mode, options)
  if (problem) return fail(problem)

  const assigned = assignedLabel(command)
  const beforeType = assigned && known.has(assigned) ? safeObjectType(api, assigned) : null

  let accepted = false
  try {
    if (mode !== 'cas' && mode !== 'scientific' && mode !== 'probability') {
      const control = drawingControl(api, command, known)
      if (control) return { result: control, warnings: [], hasUndefined: false, hasCascade: false }
    }
    api.setErrorDialogsActive(false)
    accepted = api.evalCommand(command) === true
  } catch (error) {
    return fail(error instanceof Error ? error.message : '命令执行时出现异常。')
  }
  if (!accepted) {
    const graphingHint = mode === 'graphing' ? graphingEvalHint(command) : null
    return fail(graphingHint ?? '命令未被接受。请检查英文命令名、参数顺序，以及是否引用了不存在的对象。')
  }

  const afterNames = readNames()
  const afterSet = new Set(afterNames)
  const labels = afterNames.filter((name) => !known.has(name))
  const resultName = mode === 'cas' ? labels[0] ?? assigned : (assigned ?? (labels.length === 1 ? labels[0] : undefined))
  const value = resultName ? resultValue(api, appName, resultName) : null
  if (mode === 'cas' && (!value || value === '?')) {
    for (const label of labels) api.deleteObject?.(label)
    return fail('CAS 未返回有效结果，请检查算式或命令参数。')
  }

  const warnings: string[] = []
  let hasUndefined = false
  let hasCascade = false

  if (!isDeleteCommand(command)) {
    const vanished = [...known].filter((name) => !afterSet.has(name))
    if (vanished.length > 0) {
      hasCascade = true
      warnings.push(`命令「${command}」导致原有对象 ${vanished.join('、')} 意外消失（可能因标签与多边形自动生成的边名 a、b、c 等冲突被覆盖触发级联删除）。请改用不冲突的名称（如 c1、circ、l1），并重建丢失对象。`)
    } else if (assigned && beforeType) {
      const afterType = safeObjectType(api, assigned)
      if (afterType && beforeType !== afterType) {
        hasCascade = true
        warnings.push(`命令「${command}」将已有 ${beforeType} 对象 ${assigned} 覆盖为 ${afterType}，可能与多边形边名（a、b、c 等）或已有依赖冲突。请确认是否需改用新名称。`)
      }
    }
  }

  const checkNames = new Set<string>(labels)
  if (resultName) checkNames.add(resultName)
  for (const name of checkNames) {
    const checkedValue = name === resultName ? value : resultValue(api, appName, name)
    if (hasUndefinedValue(checkedValue)) {
      hasUndefined = true
      warnings.push(`对象 ${name} 的结果为 ${checkedValue}（未定义/不存在），请检查条件或命令是否正确，切勿当作有效解。`)
    }
  }

  return {
    result: {
      command,
      status: 'ok',
      labels,
      error: null,
      value,
    },
    warnings,
    hasUndefined,
    hasCascade,
  }
}

export function hasFailure(report: ConstructionReport | null) {
  return report?.results.some((item: CommandResult) => item.status === 'failed') ?? false
}

export function runCommandsBatch(
  api: GgbApi | null,
  appName: string,
  commands: string[],
  readNames: () => string[],
  listObjects: () => GgbObject[],
  syncProbability: (okCommands: string[]) => void,
  mode?: CalculatorMode,
  options?: { angleUnit?: AngleUnit; enforceAngle?: boolean },
): ConstructionReport {
  const results: CommandResult[] = []
  const warnings: string[] = []
  let failed = false
  let hasUndefined = false
  let hasCascade = false

  for (const command of commands) {
    if (failed) {
      results.push({ command, status: 'skipped', labels: [], error: null })
      continue
    }
    const outcome = runOne(api, appName, command, new Set(readNames()), readNames, mode, options)
    results.push(outcome.result)
    if (outcome.warnings.length) warnings.push(...outcome.warnings)
    if (outcome.hasUndefined) hasUndefined = true
    if (outcome.hasCascade) hasCascade = true
    if (outcome.result.status === 'failed') failed = true
  }

  if (mode === 'probability') {
    syncProbability(results.filter((item) => item.status === 'ok').map((item) => item.command))
  }
  const warningHint = hasCascade && hasUndefined
    ? '部分命令触发了对象覆盖/意外消失，且存在未定义结果（?）。请先用 inspectBoard 核对画板、避开多边形边名冲突并重建丢失对象，再排查未定义原因。'
    : hasCascade
      ? '检测到已有对象因标签覆盖/级联删除意外消失。请避开多边形自动生成的边名（a、b、c 等），使用 c1、circ 等名称并重建丢失对象。'
      : '部分对象结果为未定义（?），请先检查条件、方程或命令是否正确；若属于构造失误请修正，若数学上确实无解请明确向用户说明。'
  return {
    results,
    objects: listObjects(),
    ...(warnings.length ? { warnings } : {}),
    hint: failed
      ? '有命令失败。请再次调用 applyCommands，只提交修正后的失败命令和尚未执行的命令，不要重复已成功的命令。'
      : warnings.length
        ? warningHint
        : mode === 'scientific' || mode === 'cas'
          ? '全部算式已成功。不要再调用工具。请用中文说明计算过程，并写出结果。'
          : mode === 'probability'
            ? '全部命令已成功。不要再调用工具。请用中文说明分布和概率，并写出结果。'
            : '请核对构造并引用画板的 value。缺少必要的测量值时先补充测量，再用中文解释图形。',
  }
}
