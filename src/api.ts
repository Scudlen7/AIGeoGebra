import { createSignal } from 'solid-js'
import { isCalculatorMode } from './modes'
import { authUser, pb } from './pb'
import type { PersonalConnection } from './providers'
import type { AngleUnit, CalculatorMode, ChatTurn, ConstructionReport } from './types'

export type PublicModel = {
  id: string
  label: string
  gateway: boolean
  connection?: PersonalConnection
  providerName?: string
  modelLabel?: string
}

export type GatewayModel = {
  id: string
  label: string
  endpoint: string
}

export type UsageSummary = {
  requests: number
  monthlyRequests: number
  monthlyQuota: number | null
  quotaResetAt: string
  sessions: number
  tokens: number
  days: Array<{ date: string; requests: number }>
  models: Array<{ model: string; requests: number; tokens: number }>
  gatewayMonth: {
    requests: number
    tokens: number
    models: Array<{ model: string; requests: number; tokens: number }>
  }
}

export type CloudSession = {
  id: string | null
  name: string
  mode: CalculatorMode
  messages: ChatTurn[]
  input: string
  report: ConstructionReport | null
  angleUnit?: AngleUnit
}

type ApiError = Error & { retryAfter?: number }

export function blankCloud(mode: CalculatorMode): CloudSession {
  return { id: null, name: '', mode, messages: [], input: '', report: null }
}

const [sessionVersion, setSessionVersion] = createSignal(0)
export { sessionVersion }
export const sessionsChanged = () => setSessionVersion(value => value + 1)

export function sessionTime(value?: string) {
  if (!value) return ''
  const date = new Date(value.replace(' ', 'T'))
  if (!Number.isFinite(+date)) return ''
  const minutes = Math.floor((Date.now() - +date) / 60000)
  if (minutes >= 0 && minutes < 60) return minutes ? minutes + ' 分钟前' : '刚刚'
  const pad = (part: number) => String(part).padStart(2, '0')
  return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export const topics = ['外接圆', '三角形', '圆锥曲线', '立体几何', '微积分', '概率检验', '函数', '方程']
export function sessionTags(text: string, mode: CalculatorMode) {
  return topics.filter(tag => text.includes(tag)
    || (tag === '立体几何' && mode === '3d')
    || (tag === '圆锥曲线' && /椭圆|抛物线|双曲线/.test(text))
    || (tag === '微积分' && /求导|积分|导数|极限/.test(text)))
}

export function sessionTitle(text: string) {
  const trimmed = text.trim().replace(/\s+/g, ' ')
    .replace(/^(?:请)?(?:帮我|为我)?(?:画出|绘制|画|构造|创建|计算|求出)\s*(?:一个|一条|一下)?\s*/, '')
    .split(/[。！？\n]/)[0].trim()
  if (!trimmed) return '未命名会话'
  const points = text.match(/[A-Z]\s*[(（][^()（）]{1,20}[)）]/g)
  const topic = text.match(/外接圆|内切圆|中垂线|角平分线|中线|切线/)?.[0] ?? text.match(/三角形/)?.[0]
  if (topic && points?.length) {
    const shape = text.match(/三角形\s*([A-Z]{3})/)?.[1]
    return [topic + ' ·', shape && '△' + shape, ...points.slice(0, 3)].filter(Boolean).join(' ').slice(0, 80)
  }
  let name = ''
  let count = 0
  for (const char of trimmed) {
    if (count >= 24) break
    name += char
    count += 1
  }
  return name || '未命名会话'
}

export function safeRedirect(value: string | string[] | null | undefined) {
  const target = Array.isArray(value) ? value[0] : value
  if (!target || !target.startsWith('/') || target.startsWith('//') || target.startsWith('/\\')) return '/dashboard'
  return target
}

export function workspacePath(id: string) {
  return `/workspace?session=${encodeURIComponent(id)}`
}

export function prepareQuestion(path: string, mode: CalculatorMode, prompt: string) {
  try {
    sessionStorage.setItem('aiggb.landing-draft', JSON.stringify({ path, mode, prompt, createdAt: Date.now() }))
  } catch {
    return '无法保存题目，请允许浏览器使用会话存储后重试。'
  }
}

export function draftWorkspacePath(mode: CalculatorMode, name = '') {
  const params = new URLSearchParams({ draft: crypto.randomUUID(), mode })
  if (name.trim()) params.set('name', name.trim())
  return `/workspace?${params}`
}

export function readableError(error: unknown, fallback: string) {
  if (error && typeof error === 'object') {
    const record = error as { message?: string; data?: { message?: string; data?: Record<string, { message?: string }> } }
    const nested = record.data?.data
    if (nested && typeof nested === 'object') {
      for (const value of Object.values(nested)) {
        if (value && typeof value.message === 'string' && value.message) return mapMessage(value.message)
      }
    }
    const message = record.data?.message || record.message || ''
    if (message) return mapMessage(message)
  }
  return fallback
}

function mapMessage(message: string) {
  const text = message.replace(/\.+$/, '')
  if (/old password/i.test(text)) return '当前密码不正确'
  if (/failed to authenticate/i.test(text)) return '邮箱或密码不正确'
  if (text === 'Something went wrong') return '请求失败'
  return text
}

export async function postAuth(path: string, body: Record<string, unknown>, withAuth = false) {
  const headers: Record<string, string> = { 'content-type': 'application/json' }
  if (withAuth && pb.authStore.token) headers.authorization = pb.authStore.token
  const response = await fetch(`${pb.baseUrl}${path}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const retryAfter = Number(data.retryAfter || data.data?.retryAfter || 0)
    const error = new Error(data.message || '请求失败') as ApiError
    if (retryAfter > 0) error.retryAfter = retryAfter
    throw error
  }
  return data as Record<string, unknown>
}

export function retryAfterOf(error: unknown) {
  if (error && typeof error === 'object' && 'retryAfter' in error) {
    const value = Number((error as ApiError).retryAfter || 0)
    return value > 0 ? value : 0
  }
  return 0
}

export async function fetchModels() {
  const response = await fetch('/api/models')
  if (!response.ok) return [] as PublicModel[]
  const data = await response.json()
  return Array.isArray(data) ? (data as PublicModel[]) : []
}

export async function fetchGateway() {
  const response = await fetch('/api/gateway')
  if (!response.ok) return [] as GatewayModel[]
  const data = await response.json()
  return Array.isArray(data.items) ? (data.items as GatewayModel[]) : []
}

export async function testModel(id: string) {
  const response = await fetch('/api/models/test', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ id }),
  })
  return response.json() as Promise<{ ok: boolean; latencyMs: number; error?: string }>
}

export async function generateCloudSessionTitle(prompt: string, reply: string, mode: CalculatorMode): Promise<string> {
  const token = pb.authStore.token
  if (!token || !prompt.trim()) return ''
  try {
    const response = await fetch('/api/sessions/title', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'X-PB-Token': token,
      },
      body: JSON.stringify({ prompt, reply, mode }),
    })
    if (!response.ok) return ''
    const data = await response.json().catch(() => null)
    return typeof data?.title === 'string' ? data.title.trim() : ''
  } catch {
    return ''
  }
}

export async function fetchSummary(): Promise<UsageSummary> {
  const response = await fetch(`${pb.baseUrl}/api/usage/summary`, {
    headers: { authorization: pb.authStore.token },
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.message || '用量读取失败')
  return data as UsageSummary
}

function isReport(value: unknown): value is ConstructionReport {
  return Boolean(value && typeof value === 'object' && Array.isArray((value as ConstructionReport).results))
}

export function fromSessionRecord(record: Record<string, unknown>): CloudSession {
  const mode = record.mode
  const safeMode = isCalculatorMode(mode) ? mode : 'geometry'
  return {
    id: String(record.id || ''),
    name: typeof record.name === 'string' ? record.name : '未命名会话',
    mode: safeMode,
    messages: Array.isArray(record.messages) ? (record.messages as ChatTurn[]) : [],
    input: typeof record.input === 'string' ? record.input : '',
    report: isReport(record.report) ? record.report : null,
    ...(safeMode === 'scientific' && (record.angleUnit === 'degree' || record.angleUnit === 'radian') ? { angleUnit: record.angleUnit } : {}),
  }
}

export async function latestCloudSession(mode: CalculatorMode) {
  const list = await pb.collection('sessions').getList(1, 1, {
    filter: `mode = "${mode}"`,
    sort: '-updated',
  })
  const item = list.items[0]
  return item ? fromSessionRecord(item as unknown as Record<string, unknown>) : blankCloud(mode)
}

export async function loadCloudSession(id: string) {
  const item = await pb.collection('sessions').getOne(id)
  return fromSessionRecord(item as unknown as Record<string, unknown>)
}

const sessionWrites = new Map<string, Promise<Record<string, unknown>>>()

export async function saveCloudSession(slot: CloudSession, messages: ChatTurn[], report: ConstructionReport | null, owner = authUser()?.id, thumbnail?: string) {
  const user = authUser()
  if (!user || user.id !== owner) throw new Error('登录账号已改变，请重新同步')
  const payload = {
    messages, input: slot.input, report, ...(thumbnail !== undefined ? { thumbnail } : {}),
    ...(slot.mode === 'scientific' && slot.angleUnit ? { angleUnit: slot.angleUnit } : {}),
  }
  const id = slot.id
  if (!id) {
    const first = messages.find((item) => item.role === 'user' && item.content.trim())
    if (!first) throw new Error('发送第一条消息后才会保存到历史会话')
    const name = slot.name.trim() || sessionTitle(first.content)
    const created = await pb.collection('sessions').create({ ...payload, name, tags: sessionTags(first.content, slot.mode), mode: slot.mode, owner: user.id })
    sessionsChanged()
    return { id: created.id, name: String(created.name || name) }
  }
  const key = `${user.id}:${id}`
  // A session can be reopened while its previous editor is still saving.
  const previous = sessionWrites.get(key)
  const write = (previous?.catch(() => undefined) ?? Promise.resolve()).then(() => {
    if (authUser()?.id !== owner) throw new Error('登录账号已改变，请重新同步')
    return pb.collection('sessions').update(id, payload)
  })
  sessionWrites.set(key, write)
  try {
    const updated = await write
    sessionsChanged()
    return { id, name: String(updated.name || slot.name || '未命名会话') }
  } finally {
    if (sessionWrites.get(key) === write) sessionWrites.delete(key)
  }
}

export function downloadJson(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

export function sessionExport(record: Record<string, unknown>) {
  return {
    id: record.id,
    name: record.name,
    mode: record.mode,
    messages: record.messages ?? [],
    input: record.input ?? '',
    report: record.report ?? null,
    ...(record.mode === 'scientific' && (record.angleUnit === 'degree' || record.angleUnit === 'radian') ? { angleUnit: record.angleUnit } : {}),
    created: record.created,
    updated: record.updated,
  }
}
