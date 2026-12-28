import { useNavigate } from '@solidjs/router'
import { For, Show, createMemo, createResource, createSignal, onCleanup } from 'solid-js'
import { pendingDelete } from './Toast'
import { Icon } from './Icon'
import { sessionVersion, sessionTime, draftWorkspacePath, readableError, workspacePath } from './api'
import { isCalculatorMode, modeDefinition, modeList } from './modes'
import { authUser, loggedIn, pb } from './pb'
import { resumeBoard } from './session'
import type { CalculatorMode } from './types'

type SessionEntry = { thumbnail?: string; updated?: string; id: string; name: string; mode: CalculatorMode; pinned?: boolean }

export function SessionSidebar(props: { mode: CalculatorMode; sessionId?: string | null; enabled: boolean; onNavigate?: () => void }) {
  const navigate = useNavigate()
  const [mode, setMode] = createSignal<CalculatorMode | ''>('')
  const [filterText, setFilterText] = createSignal('')
  const [creating, setCreating] = createSignal(false)
  const [createError, setCreateError] = createSignal('')
  const [history, { refetch }] = createResource(
    () => props.enabled && loggedIn() && `${authUser()?.id}:${props.sessionId || ''}:${sessionVersion()}`,
    async () => {
      try {
        const entries = await pb.collection('sessions').getFullList<SessionEntry>({ fields: 'id,name,mode,updated,thumbnail,pinned', sort: '-updated' })
        return { entries, error: '' }
      } catch (reason) {
        return { entries: [], error: readableError(reason, '历史会话读取失败') }
      }
    },
  )
  const entries = () => history()?.entries.filter(item => !pendingDelete(item.id)) ?? []
  // Reading the pending resource would suspend the entire workspace, including its open dialog.
  const latest = createMemo(() => history.loading ? undefined : resumeBoard(authUser()?.id, entries()))
  const sessions = () => {
    const q = filterText().trim().toLowerCase()
    return entries()
      .filter(item => (!mode() || item.mode === mode()) && (!q || (item.name || '未命名会话').toLowerCase().includes(q)))
      .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)))
  }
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
        <Icon name="plus" />{creating() ? '正在新建…' : `新建 ${modeDefinition(mode() || props.mode).label} 会话`}
      </button>
      <Show when={createError()}><p class="empty sidebar-error" role="alert">{createError()}</p></Show>
      <Show when={latest()?.id !== props.sessionId && latest()}>{item =>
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
      <Show when={!history.loading && entries().length >= 5}>
        <div class="sidebar-search">
          <Icon name="search" />
          <input
            type="search"
            aria-label="筛选侧栏会话"
            placeholder="快速筛选…"
            value={filterText()}
            onInput={(event) => setFilterText(event.currentTarget.value)}
          />
        </div>
      </Show>
      <Show when={!history.loading} fallback={
        <div class="sidebar-skeleton" role="status" aria-label="正在读取会话">
          <div class="skel-row" /><div class="skel-row short" /><div class="skel-row" />
        </div>
      }>
        <Show when={!history()?.error} fallback={
          <div class="sidebar-history-error">
            <p class="empty sidebar-error" role="alert">{history()?.error}</p>
            <button class="btn ghost" type="button" onClick={() => void refetch()}>重试</button>
          </div>
        }>
          <Show when={sessions().length > 0} fallback={<p class="empty sidebar-empty">{filterText().trim() ? '未找到匹配会话' : '这个模块还没有历史会话。'}</p>}>
            <ul class="sidebar-history">
              <For each={sessions()}>{(item) => (
                <li>
                  <a href={workspacePath(item.id)} aria-current={item.id === props.sessionId ? 'page' : undefined}
                    aria-label={item.name || '未命名会话'} title={item.name || '未命名会话'} onClick={() => props.onNavigate?.()}>
                    <span class="sidebar-thumb" data-mode={item.mode}>
                      <Show when={item.thumbnail} fallback={<Icon name={modeDefinition(item.mode).icon} />}>
                        <img src={item.thumbnail} alt="" />
                      </Show>
                    </span>
                    <span class="sidebar-item-copy">
                      <span class="sidebar-item-title">
                        <Show when={item.pinned}><Icon name="star-fill" /></Show>
                        <span class="sidebar-item-text">{item.name || '未命名会话'}</span>
                      </span>
                      <small>{modeDefinition(item.mode).label}{sessionTime(item.updated) ? ` · ${sessionTime(item.updated)}` : ''}</small>
                    </span>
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
