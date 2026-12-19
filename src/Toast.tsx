import { createSignal, For, onCleanup, Show } from 'solid-js'
import { Icon } from './Icon'
import { sessionsChanged } from './api'
import { authUser, pb } from './pb'
import { writePendingCloud } from './session'
import type { CalculatorMode } from './types'

type Tone = 'info' | 'success' | 'error'
type Notice = { text: string; tone?: Tone; id?: string; owner?: string; remove?: (leaving?: boolean) => Promise<void> }
const [queue, setQueue] = createSignal<Notice[]>([])
const timers = new Map<Notice, { timer?: number; remaining: number; startedAt: number; paused: boolean }>()

export const pendingDelete = (id: string) => queue().some(item => item.id === id && item.owner === authUser()?.id)

function clearTimer(item: Notice) {
  const entry = timers.get(item)
  if (entry?.timer) window.clearTimeout(entry.timer)
  timers.delete(item)
}

function dismiss(item: Notice) {
  clearTimer(item)
  setQueue(list => list.filter(entry => entry !== item))
}

function scheduleDismiss(item: Notice, duration = 5000) {
  const entry = { remaining: duration, startedAt: Date.now(), paused: false, timer: 0 }
  entry.timer = window.setTimeout(() => {
    if (!queue().includes(item)) return
    if (item.remove) void item.remove()
    else dismiss(item)
  }, duration)
  timers.set(item, entry)
}

function pauseToast(item: Notice) {
  const entry = timers.get(item)
  if (!entry || entry.paused) return
  entry.paused = true
  entry.remaining = Math.max(800, entry.remaining - (Date.now() - entry.startedAt))
  if (entry.timer) window.clearTimeout(entry.timer)
}

function resumeToast(item: Notice) {
  const entry = timers.get(item)
  if (!entry || !entry.paused || !queue().includes(item)) return
  entry.paused = false
  entry.startedAt = Date.now()
  entry.timer = window.setTimeout(() => {
    if (!queue().includes(item)) return
    if (item.remove) void item.remove()
    else dismiss(item)
  }, entry.remaining)
}

function enqueue(item: Notice) {
  setQueue(list => [...list.slice(-3), item])
  scheduleDismiss(item, 5000)
}

export function toast(text: string, tone: Tone = 'info') { enqueue({ text, tone }) }

export function deferDelete(id: string, mode: CalculatorMode) {
  const owner = authUser()?.id
  if (!owner || pendingDelete(id)) return
  const key = 'aiggb.deleting.' + owner + '.' + id
  const item: Notice = {
    id, owner, text: '已删除会话', tone: 'info',
    async remove(leaving) {
      if (!item.remove) return
      item.remove = undefined
      try {
        if (authUser()?.id !== owner) return
        if (leaving) {
          sessionStorage.setItem(key, mode)
          const response = await fetch(pb.baseUrl + '/api/collections/sessions/records/' + encodeURIComponent(id), {
            method: 'DELETE', headers: { authorization: pb.authStore.token }, keepalive: true,
          })
          if (!response.ok && response.status !== 404) throw new Error()
          sessionStorage.removeItem(key)
        } else await pb.collection('sessions').delete(id)
        writePendingCloud(owner, mode, null, id)
        sessionsChanged()
      } catch {
        toast('删除失败，请重试', 'error')
      } finally {
        dismiss(item)
      }
    },
  }
  enqueue(item)
}

export async function finishDeletes() {
  const owner = authUser()?.id
  if (!owner) return
  const prefix = 'aiggb.deleting.' + owner + '.'
  for (const key of Object.keys(sessionStorage).filter(key => key.startsWith(prefix))) {
    const id = key.slice(prefix.length)
    const mode = sessionStorage.getItem(key) as CalculatorMode
    sessionStorage.removeItem(key)
    if (authUser()?.id !== owner) return
    try {
      await pb.collection('sessions').delete(id)
    } catch (error) {
      if ((error as { status?: number }).status !== 404) { toast('删除失败，请重试', 'error'); continue }
    }
    writePendingCloud(owner, mode, null, id)
  }
}

export function Toasts() {
  const flush = () => queue().forEach(item => void item.remove?.(true))
  window.addEventListener('pagehide', flush)
  onCleanup(() => window.removeEventListener('pagehide', flush))
  return (
    <div class="toasts" role="status" aria-live="polite">
      <For each={queue()}>{item => (
        <div
          class="toast-item"
          data-tone={item.tone || 'info'}
          onPointerEnter={() => pauseToast(item)}
          onPointerLeave={() => resumeToast(item)}
          onFocusIn={() => pauseToast(item)}
          onFocusOut={() => resumeToast(item)}
        >
          <Icon name={item.tone === 'error' ? 'alert' : item.tone === 'success' ? 'check' : 'info'} />
          <span class="toast-text">{item.text}</span>
          <Show when={item.remove}>
            <button type="button" class="btn ghost toast-undo" onClick={() => { if (item.remove) dismiss(item) }}>撤销</button>
          </Show>
          <Show when={!item.remove}>
            <button type="button" class="toast-close" aria-label="关闭提示" onClick={() => dismiss(item)}>
              <Icon name="x" />
            </button>
          </Show>
        </div>
      )}</For>
    </div>
  )
}
