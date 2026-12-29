import { modeList } from './modes'
import type { CalculatorMode, ChatTurn, ConstructionReport, ModeSession, SessionMap } from './types'
import type { CloudSession } from './api'

export const sessionStorageKey = 'aiggb.sessions'
export const modeStorageKey = 'aiggb.mode'

const modeIds = modeList.map(({ id }) => id)

export function emptySession(): ModeSession {
  return { messages: [], input: '', report: null }
}

export function cleanCasSnapshot(xml: string) {
  // GeoGebra can persist a rejected CAS input without a label or element, blocking later assignments on reload.
  if (!xml.includes('<expression exp="') || !/<geogebra\b[^>]*\bapp="cas"/.test(xml)) return xml
  return xml.replace(/<construction\b[^>]*>[\s\S]*?<\/construction>/, construction =>
    construction.replace(/<expression exp="[^"]*"\s*\/>\s*(?=<(?:expression\b|command\b|\/construction>))/g, ''))
}

// GeoGebra rewrites window layout and zoom after mounting or fitting, even on a read-only visit.
export function boardContent(xml: string) {
  xml = cleanCasSnapshot(xml)
  const start = xml.indexOf('<construction')
  if (start < 0) return xml
  const settings = xml.slice(0, start)
    .replace(/<gui>[\s\S]*?<\/gui>|<size\b[^>]*\/>/g, '')
    .replace(/<coordSystem\b[^>]*>/g, tag => tag.replace(/\s(?:[xyz]Zero|[xyz]?scale)="[^"]*"/g, ''))
  return settings + xml.slice(start)
}

export function emptySessions(): SessionMap {
  return {
    geometry: emptySession(),
    '3d': emptySession(),
    probability: emptySession(),
    scientific: emptySession(),
    graphing: emptySession(),
    cas: emptySession(),
  }
}

function readJson(key: string): unknown {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return undefined
    return JSON.parse(raw) as unknown
  } catch {
    return undefined
  }
}

function isReport(value: unknown): value is ConstructionReport {
  if (!value || typeof value !== 'object') return false
  return Array.isArray((value as ConstructionReport).results)
}

export function normalizeSessions(value: unknown): SessionMap {
  const sessions = emptySessions()
  if (!value || typeof value !== 'object') return sessions
  const record = value as Partial<Record<CalculatorMode, Partial<ModeSession>>>
  for (const id of modeIds) {
    const item = record[id]
    if (!item) continue
    sessions[id] = {
      messages: Array.isArray(item.messages) ? (item.messages as ChatTurn[]) : [],
      input: typeof item.input === 'string' ? item.input : '',
      report: isReport(item.report) ? item.report : null,
      ...(id === 'scientific' && (item.angleUnit === 'degree' || item.angleUnit === 'radian') ? { angleUnit: item.angleUnit } : {}),
    }
  }
  return sessions
}

function pendingKey(owner: string, mode: CalculatorMode, id?: string | null) {
  return id ? `aiggb.cloud.${owner}.session.${id}` : `aiggb.cloud.${owner}.${mode}`
}

function readPendingSnapshot(key: string): CloudSession | null {
  const value = readJson(key)
  if (!value || typeof value !== 'object') return null
  const record = value as Partial<CloudSession>
  const mode = record.mode
  if (!mode || !modeIds.includes(mode)) return null
  return {
    ...normalizeSessions({ [mode]: record })[mode],
    mode,
    id: typeof record.id === 'string' && record.id ? record.id : null,
    name: typeof record.name === 'string' ? record.name : '',
  }
}

export function readPendingCloud(owner: string, mode: CalculatorMode): CloudSession | null {
  const pending = readPendingSnapshot(pendingKey(owner, mode))
  return pending?.mode === mode ? pending : null
}

export function readDraft(owner: string, id: string): CloudSession | null {
  return readPendingSnapshot(`aiggb.cloud.${owner}.draft.${id}`)
}

export function writeDraft(owner: string, id: string, slot: CloudSession) {
  const draft = slot.id ? { id: slot.id, mode: slot.mode } : slot
  localStorage.setItem(`aiggb.cloud.${owner}.draft.${id}`, JSON.stringify(draft))
}

export function rememberBoard(owner: string, id: string) {
  try { localStorage.setItem(`aiggb.cloud.${owner}.last`, JSON.stringify(id)) } catch { /* Fall back to the cloud order. */ }
}

export function resumeBoard<T extends { id: string }>(owner: string | undefined, entries: T[]) {
  const id = owner && readJson(`aiggb.cloud.${owner}.last`)
  return entries.find(item => item.id === id) ?? entries[0]
}

export function readPendingSession(owner: string, id: string): CloudSession | null {
  const pending = readPendingSnapshot(`aiggb.cloud.${owner}.session.${id}`)
  if (pending?.id === id) return pending
  // Older versions used one backup per mode. Recover it only for its own session.
  for (const mode of modeIds) {
    const legacy = readPendingCloud(owner, mode)
    if (legacy?.id === id) return legacy
  }
  return null
}

export function writePendingCloud(owner: string, mode: CalculatorMode, slot: CloudSession | null, id = slot?.id) {
  const key = pendingKey(owner, mode, id)
  if (slot) localStorage.setItem(key, JSON.stringify(slot))
  else localStorage.removeItem(key)
  if (id && readPendingCloud(owner, mode)?.id === id) {
    localStorage.removeItem(pendingKey(owner, mode))
  }
}

export function clearLocalAiggbCache() {
  const keys: string[] = []
  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index)
    if (key && key.startsWith('aiggb.')) keys.push(key)
  }
  for (const key of keys) localStorage.removeItem(key)
}

export function migrateLegacyStorage() {
  if (localStorage.getItem(sessionStorageKey)) return
  const messages = readJson('aiggb.messages')
  const input = readJson('aiggb.input')
  const report = readJson('aiggb.report')
  const hasLegacy = messages !== undefined || input !== undefined || report !== undefined
  if (!hasLegacy) return
  const sessions = emptySessions()
  sessions.geometry = {
    messages: Array.isArray(messages) ? (messages as ChatTurn[]) : [],
    input: typeof input === 'string' ? input : '',
    report: isReport(report) ? report : null,
  }
  localStorage.setItem(sessionStorageKey, JSON.stringify(sessions))
  if (!localStorage.getItem(modeStorageKey)) {
    localStorage.setItem(modeStorageKey, JSON.stringify('geometry' satisfies CalculatorMode))
  }
  localStorage.removeItem('aiggb.messages')
  localStorage.removeItem('aiggb.input')
  localStorage.removeItem('aiggb.report')
}
