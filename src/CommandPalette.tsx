import { For, Show, createEffect, createMemo, createSignal, onCleanup, onMount } from 'solid-js'
import { useNavigate } from '@solidjs/router'
import { Icon } from './Icon'
import { draftWorkspacePath, readableError, sessionVersion, workspacePath } from './api'
import { modeList } from './modes'
import { authUser, loggedIn, pb } from './pb'
import type { CalculatorMode } from './types'

export type PaletteAction = {
  id: string
  group: string
  label: string
  description?: string
  icon: string
  shortcut?: string
  keywords?: string
  run: () => void
}

const [externalActions, setExternalActions] = createSignal<PaletteAction[]>([])
const [paletteOpen, setPaletteOpen] = createSignal(false)

export function registerPaletteActions(actions: () => PaletteAction[]) {
  createEffect(() => {
    const next = actions()
    setExternalActions(next)
  })
  onCleanup(() => setExternalActions([]))
}

export function openCommandPalette() {
  setPaletteOpen(true)
}

type SessionHit = { id: string; name: string; mode: CalculatorMode; updated?: string }

export function CommandPalette(props: {
  dark: boolean
  onToggleTheme: () => void
}) {
  const navigate = useNavigate()
  let dialog!: HTMLDialogElement
  let input!: HTMLInputElement
  let listEl: HTMLDivElement | undefined
  let restoreFocus: HTMLElement | null = null
  const [query, setQuery] = createSignal('')
  const [activeIndex, setActiveIndex] = createSignal(0)
  const [recentSessions, setRecentSessions] = createSignal<SessionHit[]>([])
  const [sessionsError, setSessionsError] = createSignal('')
  const [loadedKey, setLoadedKey] = createSignal('')

  async function ensureSessions() {
    const owner = authUser()?.id || ''
    const key = `${owner}:${sessionVersion()}`
    if (!loggedIn() || !owner || loadedKey() === key) return
    setSessionsError('')
    try {
      const items = await pb.collection('sessions').getList<SessionHit>(1, 15, {
        fields: 'id,name,mode,updated',
        sort: '-updated',
      })
      setRecentSessions(items.items)
      setLoadedKey(key)
    } catch (reason) {
      setSessionsError(readableError(reason, '无法读取会话'))
    }
  }

  function close() {
    if (dialog?.open) dialog.close()
    setPaletteOpen(false)
    restoreFocus?.focus({ preventScroll: true })
    restoreFocus = null
  }

  createEffect(() => {
    if (paletteOpen()) {
      restoreFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
      setQuery('')
      setActiveIndex(0)
      if (!dialog.open) dialog.showModal()
      void ensureSessions()
      queueMicrotask(() => input?.focus())
    } else if (dialog?.open) {
      dialog.close()
    }
  })

  onMount(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        if (paletteOpen()) close()
        else {
          if (document.querySelector('dialog[open]') && !dialog.open) return
          setPaletteOpen(true)
        }
      }
    }
    window.addEventListener('keydown', onKey)
    onCleanup(() => window.removeEventListener('keydown', onKey))
  })

  const allActions = createMemo<PaletteAction[]>(() => {
    const items: PaletteAction[] = []
    for (const action of externalActions()) items.push(action)
    for (const mode of modeList) {
      items.push({
        id: `new-${mode.id}`,
        group: loggedIn() ? '新建数学会话' : '切换数学模式',
        label: `${loggedIn() ? '新建' : '切换到'}${mode.fullLabel}`,
        description: mode.shortDesc,
        icon: mode.icon,
        keywords: `${mode.id} ${mode.label} ${mode.fullLabel} new 新建`,
        run: () => navigate(loggedIn() ? draftWorkspacePath(mode.id) : `/try?mode=${mode.id}`),
      })
    }
    if (loggedIn()) {
      for (const item of recentSessions()) {
        const title = item.name || '未命名会话'
        const def = modeList.find((m) => m.id === item.mode)
        items.push({
          id: `session-${item.id}`,
          group: '最近会话',
          label: title,
          description: def?.fullLabel || item.mode,
          icon: def?.icon || 'triangle',
          keywords: `${title} ${def?.label || ''} ${def?.fullLabel || ''}`,
          run: () => navigate(workspacePath(item.id)),
        })
      }
    }
    items.push(
      {
        id: 'nav-home',
        group: '页面导航',
        label: '返回首页',
        icon: 'home',
        keywords: 'home 首页',
        run: () => navigate('/'),
      },
      ...(loggedIn()
        ? [
            {
              id: 'nav-dashboard',
              group: '页面导航',
              label: '我的工作台',
              icon: 'chat-circle-text',
              keywords: 'dashboard 工作台 历史',
              run: () => navigate('/dashboard'),
            },
            {
              id: 'nav-models',
              group: '页面导航',
              label: '模型偏好设置',
              icon: 'sliders',
              keywords: 'models provider api key 模型 供应商',
              run: () => navigate('/settings/models'),
            },
            {
              id: 'nav-security',
              group: '页面导航',
              label: '账户安全设置',
              icon: 'shield',
              keywords: 'security password email 密码 邮箱 昵称',
              run: () => navigate('/settings/security'),
            },
            {
              id: 'nav-data',
              group: '页面导航',
              label: '数据管理',
              icon: 'database',
              keywords: 'data export cache 导出 缓存 删除',
              run: () => navigate('/settings/data'),
            },
          ]
        : [
            {
              id: 'nav-login',
              group: '页面导航',
              label: '登录账户',
              icon: 'logout',
              keywords: 'login 登录',
              run: () => navigate('/login'),
            },
          ]),
      {
        id: 'nav-help',
        group: '页面导航',
        label: '帮助与示例',
        icon: 'book',
        keywords: 'help examples shortcuts 帮助 示例 快捷键',
        run: () => navigate('/help'),
      },
      {
        id: 'theme-toggle',
        group: '偏好设置',
        label: props.dark ? '切换到浅色制图主题' : '切换到深色黑板主题',
        icon: props.dark ? 'sun' : 'moon',
        keywords: 'theme dark light 主题 深色 浅色',
        run: () => props.onToggleTheme(),
      },
    )
    return items
  })

  const filtered = createMemo(() => {
    const terms = query().trim().toLowerCase().split(/\s+/).filter(Boolean)
    if (!terms.length) return allActions()
    return allActions().filter((item) => {
      const hay = `${item.group} ${item.label} ${item.description || ''} ${item.keywords || ''}`.toLowerCase()
      return terms.every((term) => hay.includes(term))
    })
  })

  const groups = createMemo(() => {
    const map = new Map<string, Array<{ action: PaletteAction; flatIndex: number }>>()
    filtered().forEach((action, flatIndex) => {
      const bucket = map.get(action.group) ?? []
      bucket.push({ action, flatIndex })
      map.set(action.group, bucket)
    })
    return [...map.entries()]
  })

  function runAt(index: number) {
    const item = filtered()[index]
    if (!item) return
    close()
    item.run()
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.isComposing) return
    if (event.key === 'Escape') {
      event.preventDefault()
      close()
    } else if (event.key === 'ArrowDown') {
      event.preventDefault()
      const next = Math.min(filtered().length - 1, activeIndex() + 1)
      setActiveIndex(Math.max(0, next))
      listEl?.querySelector(`[data-idx="${next}"]`)?.scrollIntoView({ block: 'nearest' })
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      const next = Math.max(0, activeIndex() - 1)
      setActiveIndex(next)
      listEl?.querySelector(`[data-idx="${next}"]`)?.scrollIntoView({ block: 'nearest' })
    } else if (event.key === 'Enter') {
      event.preventDefault()
      runAt(activeIndex())
    }
  }

  return (
    <dialog
      ref={dialog}
      class="command-palette"
      role="dialog"
      aria-modal="true"
      aria-label="快捷命令面板"
      onCancel={(event) => {
        event.preventDefault()
        close()
      }}
      onClose={() => setPaletteOpen(false)}
      onClick={(event) => {
        if (event.target === dialog) close()
      }}
    >
      <div class="command-palette-search">
        <Icon name="search" />
        <input
          ref={input}
          type="search"
          role="combobox"
          aria-expanded="true"
          aria-controls="command-palette-list"
          aria-label="搜索命令或会话"
          placeholder="搜索操作、切换模式、打开会话或切换主题…"
          autocomplete="off"
          value={query()}
          onInput={(event) => {
            setQuery(event.currentTarget.value)
            setActiveIndex(0)
          }}
          onKeyDown={onKeyDown}
        />
        <kbd>Esc</kbd>
      </div>
      <div ref={listEl} id="command-palette-list" class="command-palette-list" role="listbox" aria-label="可执行命令">
        <Show when={sessionsError()}>
          <p class="command-palette-note" role="status">{sessionsError()}</p>
        </Show>
        <Show when={filtered().length > 0} fallback={<p class="command-palette-empty" role="status">未找到匹配的操作或会话</p>}>
          <For each={groups()}>{([groupName, entries]) => (
            <div class="command-palette-group" role="group" aria-label={groupName}>
              <p class="command-palette-group-title" aria-hidden="true">{groupName}</p>
              <For each={entries}>{({ action, flatIndex }) => (
                <button
                  type="button"
                  role="option"
                  data-idx={flatIndex}
                  class="command-palette-item"
                  classList={{ 'is-active': activeIndex() === flatIndex }}
                  aria-selected={activeIndex() === flatIndex}
                  onMouseMove={() => setActiveIndex(flatIndex)}
                  onClick={() => runAt(flatIndex)}
                >
                  <span class="command-palette-icon"><Icon name={action.icon} /></span>
                  <span class="command-palette-copy">
                    <strong>{action.label}</strong>
                    <Show when={action.description}><small>{action.description}</small></Show>
                  </span>
                  <Show when={action.shortcut}><kbd>{action.shortcut}</kbd></Show>
                </button>
              )}</For>
            </div>
          )}</For>
        </Show>
      </div>
      <footer class="command-palette-foot" aria-hidden="true">
        <span><kbd>↑</kbd><kbd>↓</kbd> 选择</span>
        <span><kbd>Enter</kbd> 执行</span>
        <span><kbd>Esc</kbd> 关闭</span>
      </footer>
    </dialog>
  )
}
