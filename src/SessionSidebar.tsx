import { useNavigate } from '@solidjs/router'
import { For, Show, createResource, createSignal, onCleanup } from 'solid-js'
import { pendingDelete } from './Toast'
import { Icon } from './Icon'
import { sessionVersion, sessionTime, draftWorkspacePath, readableError, workspacePath } from './api'
import { isCalculatorMode, modeDefinition, modeList } from './modes'
import { authUser, loggedIn, pb } from './pb'
import type { CalculatorMode } from './types'

type SessionEntry = { thumbnail?: string; updated?: string; id: string; name: string; mode: CalculatorMode }

export function SessionSidebar(props: { mode: CalculatorMode; sessionId?: string | null; enabled: boolean; onNavigate?: () => void }) {
  const navigate = useNavigate()
  const [mode, setMode] = createSignal<CalculatorMode | ''>('')
  const [creating, setCreating] = createSignal(false)
  const [createError, setCreateError] = createSignal('')
  const [history, { refetch }] = createResource(
    () => props.enabled && loggedIn() && `${authUser()?.id}:${props.sessionId || ''}:${sessionVersion()}`,
    async () => {
      try {
        const entries = await pb.collection('sessions').getFullList<SessionEntry>({ fields: 'id,name,mode,updated,thumbnail', sort: '-updated' })
        return { entries, error: '' }
      } catch (reason) {
        return { entries: [], error: readableError(reason, '历史会话读取失败') }
      }
    },
  )
  const entries = () => history()?.entries.filter(item => !pendingDelete(item.id)) ?? []
  const latest = () => entries()[0]
  const sessions = () => entries().filter(item => !mode() || item.mode === mode())
  let disposed = false
  onCleanup(() => { disposed = true })

  async function createSession() {
    const owner = authUser()?.id
    if (!owner || creating()) return
    setCreating(true)
    setCreateError('')
    try {
      const path = draftWorkspacePath(mode() || props.mode)
      if (disposed || authUser()?.id !== owner) return
      props.onNavigate?.()
      navigate(path)
    } catch (reason) {
      if (!disposed) setCreateError(readableError(reason, '新建会话失败'))
    } finally {
      if (!disposed) setCreating(false)
    }
  }

  return (
    <section class="sidebar-sessions" aria-label="侧栏会话">
      <button class="btn sidebar-create" type="button" disabled={creating()} onClick={() => void createSession()}>
        <span aria-hidden="true">+</span>{creating() ? '正在新建…' : `新建 ${modeDefinition(mode() || props.mode).label} 会话`}
      </button>
      <Show when={createError()}><p class="empty sidebar-error" role="alert">{createError()}</p></Show>
      <Show when={!history.loading && !history()?.error && latest() && latest()!.id !== props.sessionId ? latest() : undefined}>{item =>
        <a class="resume" aria-label="继续上次" title={item().name || '未命名会话'}
          href={workspacePath(item().id)} onClick={() => props.onNavigate?.()}>
          <span class="resume-kicker">继续上次 · {modeDefinition(item().mode).label}</span>
          <strong class="resume-name">{item().name || '未命名会话'}</strong>
        </a>}
      </Show>
      <div class="sidebar-history-head">
        <h2>历史会话</h2>
        <select aria-label="会话模块" value={mode()} disabled={creating()} onChange={(event) => {
          const next = event.currentTarget.value
          if (next === '' || isCalculatorMode(next)) setMode(next)
        }}>
          <option value="">全部</option>
          <For each={modeList}>{(item) => <option value={item.id}>{item.label}</option>}</For>
        </select>
      </div>
      <Show when={!history.loading} fallback={<p class="empty" role="status">正在读取会话…</p>}>
        <Show when={!history()?.error} fallback={<div class="sidebar-history-error"><p class="empty sidebar-error" role="alert">{history()?.error}</p><button class="btn ghost" type="button" onClick={() => void refetch()}>重试</button></div>}>
          <Show when={sessions().length > 0} fallback={<p class="empty">这个模块还没有历史会话。</p>}>
            <ul class="sidebar-history">
              <For each={sessions()}>{(item) => (
                <li>
                  <a href={workspacePath(item.id)} aria-current={item.id === props.sessionId ? 'page' : undefined}
                    aria-label={item.name || '未命名会话'} title={item.name || '未命名会话'} onClick={() => props.onNavigate?.()}>
                    <Show when={item.thumbnail} fallback={<Icon name={modeDefinition(item.mode).icon} />}><img src={item.thumbnail} alt="" /></Show>
                    <span>{item.name || '未命名会话'}<small>{modeDefinition(item.mode).label} · {sessionTime(item.updated)}</small></span>
                  </a>
                </li>
              )}</For>
            </ul>
          </Show>
        </Show>
      </Show>
    </section>
  )
}
