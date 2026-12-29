import { For, Show } from 'solid-js'
import { AccountBar } from './AccountBar'
import { dialogTrigger } from './confirmation'
import { Icon } from './Icon'
import { MenuButton } from './MenuButton'
import { modeDefinition, modeList } from './modes'
import { loggedIn } from './pb'
import type { workspaceExports } from './workspace-export'
import type { CalculatorMode } from './types'

export function WorkspaceHeader(props: {
  activeMode: CalculatorMode
  sessionId: string | null | undefined
  shownName: string
  editingName: boolean
  setEditingName: (value: boolean) => void
  onRename: (value: string) => void
  syncNote: { ok: boolean; text: string }
  showRetrySync: boolean
  syncing: boolean
  running: boolean
  boardReady: boolean
  workspaceReady: boolean
  hasModeChange: boolean
  exports: ReturnType<typeof workspaceExports>
  onRetrySync: () => void
  onExport: (format: string) => void
  onShare: () => void
  onSwitchMode: (mode: CalculatorMode) => void
}) {
  const current = () => modeDefinition(props.activeMode)
  const exportButtons = () => <>
    <For each={props.exports}>{item =>
      <button type="button" disabled={!props.boardReady || props.running} onClick={() => props.onExport(item.format)}>
        <Icon name={item.icon} />{item.label}
      </button>}</For>
    <Show when={!props.boardReady || props.running}>
      <p class="menu-hint">{props.running ? '正在生成中，完成后可导出' : '画板就绪后可导出'}</p>
    </Show>
  </>
  const shareButton = () => (
    <Show when={props.sessionId}>
      <button type="button" class="btn ghost share-trigger" aria-label="分享" title="分享" aria-haspopup="dialog"
        onClick={dialogTrigger(props.onShare)}><Icon name="share" /><span>分享</span></button>
    </Show>
  )

  return (
    <AccountBar workbenchMode={props.activeMode} sessionId={props.sessionId}>
      <div class="workspace-head">
        <div class="workspace-identity">
          <Show when={loggedIn()} fallback={<h1>{current().title}</h1>}>
            <Show when={!props.editingName} fallback={
              <input aria-label="会话名称" maxlength={80} value={props.shownName} ref={(el) => queueMicrotask(() => el.select())}
                onKeyDown={(event) => {
                  if (event.isComposing) return
                  if (event.key === 'Escape') { event.stopPropagation(); props.setEditingName(false) }
                  if (event.key === 'Enter') props.onRename(event.currentTarget.value)
                }} />
            }>
              <div class="session-title">
                <h1 class="session-name" title={props.shownName} onDblClick={() => props.setEditingName(true)}><span class="visually-hidden">当前会话 </span>{props.shownName}</h1>
                <button type="button" class="rename-trigger" aria-label="重命名会话" title="重命名会话" disabled={props.syncing || props.running} onClick={() => props.setEditingName(true)}><Icon name="pencil" /></button>
              </div>
            </Show>
          </Show>
          <Show when={props.syncNote.text}>
            <p class="sync-note" title={props.syncNote.text} classList={{ ok: props.syncNote.ok, bad: !props.syncNote.ok }}>
              <span class="sync-dot" aria-hidden="true" />
              {props.syncNote.text}
            </p>
          </Show>
          <Show when={props.showRetrySync}>
            <button class="btn ghost" type="button" disabled={props.running || props.syncing} onClick={props.onRetrySync}>
              {props.syncing ? '同步中…' : '重试同步'}
            </button>
          </Show>
        </div>
        <div class="file-actions">
          <MenuButton class="exports" label="导出" trigger={<>导出 <Icon name="caret-down" /></>}>{exportButtons()}</MenuButton>
          {shareButton()}
        </div>
        <Show when={!props.hasModeChange}>
          <nav class="modes" aria-label="计算器模式">
            <For each={modeList}>{(item) => (
              <button type="button" classList={{ active: props.activeMode === item.id }} aria-pressed={props.activeMode === item.id}
                disabled={props.running} onClick={() => props.onSwitchMode(item.id)}>{item.label}</button>
            )}</For>
          </nav>
        </Show>
        <nav class="session-modes" classList={{ 'guest-actions': !props.hasModeChange }} aria-label="会话模块">
          <span class="mode-badge"><Icon name={current().icon} />{props.activeMode === 'cas' ? '符号计算（CAS）' : current().label}</span>
          <MenuButton class="new-module" label={loggedIn() ? '＋ 新建与更多' : '更多操作'} disabled={props.running || !props.workspaceReady}
            trigger={<><Icon name="plus" /><span class="wide-only">新建<span class="compact-more">与更多</span></span><span class="small-only">更多</span><Icon name="caret-down" /></>}>
            <p>{loggedIn() ? '新建会话' : '切换模块'}</p>
            <For each={modeList}>{(item) => (
              <button type="button" onClick={() => props.onSwitchMode(item.id)}><Icon name={item.icon} />{item.id === 'cas' ? '符号计算（CAS）' : item.label}
                <Show when={props.activeMode === item.id}><small class="settings-badge">当前</small></Show></button>
            )}</For>
            <div class="extra-actions">
              <hr />{exportButtons()}<div class="small-only">{shareButton()}</div>
              <Show when={loggedIn()}><a href="/settings/models"><Icon name="sliders" />模型偏好</a></Show>
            </div>
          </MenuButton>
        </nav>
      </div>
    </AccountBar>
  )
}
