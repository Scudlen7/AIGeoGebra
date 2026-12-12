import { createSignal, For, Show } from 'solid-js'
import { sessionsChanged } from './api'
import { authUser, pb } from './pb'
import { writePendingCloud } from './session'
import type { CalculatorMode } from './types'

type Notice = { text: string; id?: string; owner?: string; remove?: (leaving?: boolean) => Promise<void> }
const [queue, setQueue] = createSignal<Notice[]>([])
export const pendingDelete = (id: string) => queue().some(item => item.id === id && item.owner === authUser()?.id)

function dismiss(item: Notice) {
  setQueue(list => list.filter(entry => entry !== item))
}

function enqueue(item: Notice) {
  setQueue(list => [...list, item])
  window.setTimeout(() => {
    if (!queue().includes(item)) return
    if (item.remove) void item.remove()
    else dismiss(item)
  }, 5000)
}

export function toast(text: string) { enqueue({ text }) }

export function deferDelete(id: string, mode: CalculatorMode) {
  const owner = authUser()?.id
  if (!owner || pendingDelete(id)) return
  const key = 'aiggb.deleting.' + owner + '.' + id
  const item: Notice = {
    id, owner, text: '已删除会话',
    async remove(leaving) {
      if (!item.remove) return
      item.remove = undefined
      try {
        if (authUser()?.id !== owner) return
        if (leaving) {
          // Cross-origin preflight may outlive pagehide. Retry once in the same tab.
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
        toast('删除失败，请重试')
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
      if ((error as { status?: number }).status !== 404) { toast('删除失败，请重试'); continue }
    }
    writePendingCloud(owner, mode, null, id)
  }
}

export function Toasts() {
  window.addEventListener('pagehide', () => queue().forEach(item => void item.remove?.(true)))
  return <div class="toasts" role="status"><For each={queue()}>{item =>
    <div>{item.text}<Show when={item.remove}><button class="btn ghost" onClick={() => {
      if (item.remove) dismiss(item)
    }}>撤销</button></Show></div>}
  </For></div>
}
