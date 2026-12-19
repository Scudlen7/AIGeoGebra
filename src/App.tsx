import { createAutofocus } from '@solid-primitives/autofocus'
import { createShortcut } from '@solid-primitives/keyboard'
import { createResizeObserver } from '@solid-primitives/resize-observer'
import { throttle } from '@solid-primitives/scheduled'
import { makePersisted } from '@solid-primitives/storage'
import { writeClipboard } from '@solid-primitives/clipboard'
import { For, Show, createMemo, createSignal, onCleanup, onMount, type Signal } from 'solid-js'
import { registerPaletteActions, type PaletteAction } from './CommandPalette'
import { QuestionTools } from './QuestionTools'
import { AttachmentList, AttachmentPreviewModal, type AttachmentPreviewState } from './AttachmentStrip'
import {
  buildAttachmentPayload,
  countAttachmentImages,
  MAX_ATTACHMENTS,
  MAX_IMAGES,
  prepareAttachment,
  type ComposerAttachment,
} from './attachments'
import { toast } from './Toast'
import { Share } from './Share'
import { AccountBar } from './AccountBar'
import { CommandLog } from './CommandLog'
import { Icon } from './Icon'
import { MenuButton } from './MenuButton'
import { ModelPicker } from './ModelPicker'
import { sessionsChanged, downloadJson, sessionExport, blankCloud, fetchModels, generateCloudSessionTitle, loadCloudSession, readableError, saveCloudSession, latestCloudSession, type CloudSession, type PublicModel } from './api'
import { exportPng, exportSvg, thumbnail, captureBoard, fitBoard, scheduleFit, highlightObjects, getApi, listObjects, mountBoard, onBoardChange, resetBoard, resizeBoard, restoreBoard, restoreCommands, setCoordinateSystem, setKeyboardOnFocus, unmountBoard } from './board'
import { hasFailure, runTurn } from './chat'
import { createConfirmation } from './confirmation'
import { renderMarkdown } from './markdown'
import { assistantText } from './assistant-text'
import { isCalculatorMode, modeDefinition, modeList } from './modes'
import { authUser, loggedIn, pb } from './pb'
import { fetchProviders, personalModels, preferredModel } from './providers'
import { emptySession, emptySessions, migrateLegacyStorage, modeStorageKey, normalizeSessions, readPendingCloud, readPendingSession, readDraft, writeDraft, sessionStorageKey, writePendingCloud } from './session'
import type { AngleUnit, CalculatorMode, ChatTurn, CommandRound, ModeSession, SessionMap, TurnActivity } from './types'

const minimumConversationShare = 30
const maximumConversationShare = 65
const defaultConversationShare = 36
type ClearScope = 'board' | 'session' | 'recover'
type ModeTurnAttachments = { owner: string; turns: Record<number, ComposerAttachment[]> }

function formatDuration(ms: number) {
  const seconds = Math.max(0.1, ms / 1000)
  if (seconds < 60) return `${seconds.toFixed(1)} 秒`
  const minutes = Math.floor(seconds / 60)
  const rest = Math.round(seconds % 60)
  return rest ? `${minutes} 分 ${rest} 秒` : `${minutes} 分钟`
}

function AssistantReply(props: {
  text: string
  reasoning?: string
  steps?: string[]
  durationMs?: number
  live?: boolean
  activity?: TurnActivity | null
  open?: boolean
  onToggle?: (open: boolean) => void
}) {
  const stepList = () => props.live ? props.activity?.steps ?? [] : props.steps ?? []
  const hasDetails = () => Boolean(props.live || props.reasoning || stepList().length)
  return <>
    <div class="assistant-label"><img src="/design/mark.svg" width="20" height="20" alt="" />数学助手</div>
    <Show when={hasDetails()} fallback={
      <Show when={props.durationMs}><p class="thinking-meta">工作 {formatDuration(props.durationMs!)}</p></Show>
    }>
      <details class="thinking-box" classList={{ 'is-live': Boolean(props.live) }}
        open={props.live ? props.open : undefined}
        onToggle={event => props.onToggle?.(event.currentTarget.open)}>
        <summary>
          <Show when={props.live}><span class="thinking-dot" aria-hidden="true" /></Show>
          <span class="thinking-title">
            {props.live
              ? (props.activity?.label || '正在处理…')
              : props.reasoning ? '思考过程' : `执行过程（${stepList().length} 步）`}
          </span>
          <Show when={props.durationMs != null}>
            <span class="thinking-time">{props.live ? '已工作 ' : '工作 '}{formatDuration(props.durationMs!)}</span>
          </Show>
        </summary>
        <Show when={stepList().length || props.reasoning}>
          <div class="thinking-body">
            <Show when={stepList().length}>
              <ul class="thinking-steps">
                <For each={stepList()}>{step => <li>{step}</li>}</For>
              </ul>
            </Show>
            <Show when={props.reasoning}>
              <div class="thinking-text">{props.reasoning}</div>
            </Show>
          </div>
        </Show>
      </details>
    </Show>
    <Show when={props.text}>
      <div class="md" ref={el => {
        const layout = () => el.querySelectorAll<HTMLElement>('.katex-display').forEach(math => {
          math.style.fontSize = ''
          if (math.scrollWidth > math.clientWidth) math.style.fontSize = 'max(14px,.9em)'
          const fade = () => math.classList.toggle('more-math', math.scrollLeft + math.clientWidth < math.scrollWidth - 1)
          math.onscroll = fade
          fade()
        })
        createResizeObserver(el, layout)
        const observer = new MutationObserver(layout)
        observer.observe(el, { childList: true })
        onCleanup(() => observer.disconnect())
      }} innerHTML={renderMarkdown(props.text)} />
    </Show>
  </>
}

function emptyCloudMap(): Record<CalculatorMode, CloudSession> {
  return {
    geometry: blankCloud('geometry'),
    '3d': blankCloud('3d'),
    probability: blankCloud('probability'),
    scientific: blankCloud('scientific'),
    graphing: blankCloud('graphing'),
    cas: blankCloud('cas'),
  }
}

export function App(props: { sessionId?: string; draftId?: string; initialMode?: CalculatorMode; initialName?: string; onSessionSaved?: (id: string) => void; onModeChange?: (mode: CalculatorMode) => void; onTrialModeChange?: (mode: CalculatorMode) => void }) {
  migrateLegacyStorage()
  const [loadingModels, setLoadingModels] = createSignal(true)
  const [savingModel, setSavingModel] = createSignal(false)
  const [models, setModels] = createSignal<PublicModel[]>([])
  const [boardReady, setBoardReady] = createSignal(false)
  const [boardError, setBoardError] = createSignal('')
  const [workspaceReady, setWorkspaceReady] = createSignal(false)
  const [mode, setMode] = makePersisted<CalculatorMode, Signal<CalculatorMode>>(createSignal<CalculatorMode>('geometry'), {
    name: modeStorageKey,
  })
  const [sessions, setSessions] = makePersisted<SessionMap, Signal<SessionMap>>(createSignal(emptySessions()), {
    name: sessionStorageKey,
    deserialize: (data) => normalizeSessions(JSON.parse(data)),
  })
  const [cloudSlots, setCloudSlots] = createSignal(emptyCloudMap())
  const [draft, setDraft] = createSignal('')
  const [liveReasoning, setLiveReasoning] = createSignal('')
  const [liveActivity, setLiveActivity] = createSignal<TurnActivity | null>(null)
  const [liveThinkingOpen, setLiveThinkingOpen] = createSignal(true)
  const [elapsedMs, setElapsedMs] = createSignal(0)
  const [running, setRunning] = createSignal(false)
  const [thinkingEnabled, setThinkingEnabled] = makePersisted<boolean, Signal<boolean>>(createSignal(true), { name: 'aiggb.thinking' })
  const [turnAttachments, setTurnAttachments] = createSignal<Partial<Record<CalculatorMode, ModeTurnAttachments>>>({})
  const [mobileView, setMobileView] = createSignal<'chat' | 'board'>('chat')
  const [conversationShare, setConversationShare] = makePersisted<number, Signal<number>>(createSignal(defaultConversationShare), {
    name: 'aiggb.conversation-share',
    deserialize: (data) => {
      const share = Number(data)
      return share >= minimumConversationShare && share <= maximumConversationShare ? share : defaultConversationShare
    },
  })
  const [error, setError] = createSignal('')
  const [syncNote, setSyncNote] = createSignal({ ok: false, text: '' })
  const [pendingModes, setPendingModes] = createSignal<Partial<Record<CalculatorMode, boolean>>>({})
  const [retryModes, setRetryModes] = createSignal<Partial<Record<CalculatorMode, boolean>>>({})
  const [syncing, setSyncing] = createSignal(false)
  const [focused, setFocused] = createSignal(false)
  const [attachments, setAttachments] = createSignal<ComposerAttachment[]>([])
  const [attaching, setAttaching] = createSignal(false)
  const [draggingFiles, setDraggingFiles] = createSignal(false)
  const [preview, setPreview] = createSignal<AttachmentPreviewState | null>(null)
  const [editingName, setEditingName] = createSignal(false)
  const [sharing, setSharing] = createSignal(false)
  const [presentation, setPresentation] = createSignal(false)
  const [guide, setGuide] = createSignal(-1)
  const steps = ['在下方输入中文数学题。', '在画板上拖动对象，或选择工具手动描点。', '用适配调整视野，导出讲义或分享只读链接。']
  const [keyboard, setKeyboard] = createSignal(false)
  const [softCanvas, setSoftCanvas] = makePersisted<boolean, Signal<boolean>>(createSignal(false), { name: 'aiggb.soft-canvas' })
  const [invertCanvas, setInvertCanvas] = makePersisted<boolean, Signal<boolean>>(createSignal(false), { name: 'aiggb.invert-canvas' })
  const [followUpHint, setFollowUpHint] = createSignal(false)
  const [showJumpBottom, setShowJumpBottom] = createSignal(false)
  const [copiedReply, setCopiedReply] = createSignal<number | null>(null)
  const [frame, setFrame] = createSignal<HTMLDivElement>()
  const [showAxes, setShowAxes] = makePersisted<boolean, Signal<boolean>>(createSignal(false), { name: 'aiggb.axes' })
  const [angleUnit, setAngleUnit] = makePersisted<AngleUnit, Signal<AngleUnit>>(createSignal<AngleUnit>('degree'), {
    name: 'aiggb.angle',
  })
  let dragDepth = 0
  let host: HTMLDivElement | undefined
  let dividerGrabOffset = 0
  let inputEl: HTMLTextAreaElement | undefined
  const confirmation = createConfirmation()
  let transcript!: HTMLDivElement
  let messagesEl!: HTMLDivElement
  let followMessages = true
  let lastBottom = 0
  let focusButton!: HTMLButtonElement
  let controller: AbortController | undefined
  let loadGeneration = 0
  let modelGeneration = 0
  let cloudGeneration = 0
  let authSeen = ''
  let turnGeneration = 0
  let loadedOwner = ''
  let loadedMode: CalculatorMode | null = null
  let stopBoardChanges: (() => void) | undefined
  let snapshotTimer: number | undefined
  let syncTimer: number | undefined
  let elapsedTimer: number | undefined
  let userToggledThinking = false
  const cloudLoaded = new Set<CalculatorMode>()
  const revisions = new Map<CalculatorMode, number>()
  const saving = new Map<CalculatorMode, number>()
  const titledSessions = new Set<string>()
  const renamedSessions = new Set<string>()
  const ownerId = () => loggedIn() ? authUser()!.id : ''

  const activeMode = (): CalculatorMode => (isCalculatorMode(mode()) ? mode() : 'geometry')
  const current = () => modeDefinition(activeMode())
  const unit = (): AngleUnit => {
    const saved = activeMode() === 'scientific' ? activeSession().angleUnit : undefined
    return saved ?? (angleUnit() === 'radian' ? 'radian' : 'degree')
  }
  const activeSession = () => {
    if (loggedIn()) return cloudSlots()[activeMode()] ?? blankCloud(activeMode())
    return { ...(sessions()[activeMode()] ?? emptySession()), id: null, name: '', mode: activeMode() }
  }
  const messagesFor = (id: CalculatorMode) => (loggedIn() ? cloudSlots()[id]?.messages ?? [] : (sessions()[id] ?? emptySession()).messages)
  const shownName = () => cloudSlots()[activeMode()]?.name || (activeSession().id ? '未命名会话' : '新会话')
  const rounds = createMemo<CommandRound[]>(() => {
    const report = activeSession().report
    if (report?.timeline) return report.timeline
    // Legacy snapshots only identify the latest batch, not its conversation turn.
    return report?.results.length ? [{ turn: 0, batches: [report.results] }] : []
  })
  const hasGraphics = () => Boolean(current().applet?.showToolBar)

  function drawingAt(index: number) {
    const turn = messagesFor(activeMode()).slice(0, index).filter(message => message.role === 'user').length
    const round = rounds().find(item => !item.archived && (item.turn === turn || (!item.turn && index === messagesFor(activeMode()).length - 1)))
    const commands = round?.batches.flat().filter(item => item.status === 'ok')
    return commands?.length ? commands : undefined
  }

  let highlightTimer: number
  let replyCopyTimer: number | undefined
  onCleanup(() => { window.clearTimeout(highlightTimer); window.clearTimeout(replyCopyTimer) })

  async function copyReply(text: string, index: number) {
    await writeClipboard(text)
    setCopiedReply(index)
    window.clearTimeout(replyCopyTimer)
    replyCopyTimer = window.setTimeout(() => setCopiedReply(null), 1600)
    toast('已复制解答内容', 'success')
  }

  function onMarkdownClick(event: MouseEvent) {
    const target = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-copy-code]') : null
    if (!target) return
    const code = target.closest('.code-block')?.querySelector('pre code')?.textContent ?? ''
    if (!code) return
    void writeClipboard(code).then(() => {
      target.textContent = '已复制'
      window.setTimeout(() => { if (target.isConnected) target.textContent = '复制' }, 1400)
    })
  }

  function beginFollowUp() {
    setMobileView('chat')
    setFollowUpHint(true)
    queueMicrotask(() => {
      inputEl?.focus()
      inputEl?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    })
  }

  function jumpToBottom() {
    if (!transcript) return
    followMessages = true
    setShowJumpBottom(false)
    transcript.scrollTo({ top: transcript.scrollHeight, behavior: 'smooth' })
  }

  registerPaletteActions(() => {
    const actions: PaletteAction[] = []
    if (boardReady() && !running()) {
      if (activeMode() === 'geometry') {
        actions.push({
          id: 'ws-axes',
          group: '画板操作',
          label: showAxes() ? '隐藏坐标系' : '显示坐标系',
          icon: 'axes',
          run: () => {
            const next = !showAxes()
            setShowAxes(next)
            setCoordinateSystem(next)
          },
        })
      }
      if (hasGraphics()) {
        actions.push({
          id: 'ws-fit',
          group: '画板操作',
          label: '图形居中适配',
          icon: 'fit',
          run: () => fitBoard(),
        })
      }
      actions.push(
        { id: 'ws-export-png', group: '导出与分享', label: '导出图片 (PNG)', icon: 'download', run: () => void saveFile('PNG') },
        { id: 'ws-export-svg', group: '导出与分享', label: '导出矢量图 (SVG)', icon: 'download', run: () => void saveFile('SVG') },
        { id: 'ws-export-pdf', group: '导出与分享', label: '导出讲义 (PDF)', icon: 'file-text', run: () => void saveFile('PDF') },
        { id: 'ws-export-json', group: '导出与分享', label: '导出会话数据 (JSON)', icon: 'download', run: () => void saveFile('JSON') },
        { id: 'ws-clear', group: '画板操作', label: '清空画板对象', icon: 'trash', run: () => requestClear('board') },
      )
    }
    actions.push(
      { id: 'ws-focus', group: '视图与演示', label: focused() ? '退出专注画板' : '进入专注画板', icon: focused() ? 'collapse' : 'expand', shortcut: 'Esc', run: toggleFocus },
      { id: 'ws-present', group: '视图与演示', label: presentation() ? '退出投屏大字号' : '开启投屏大字号', icon: 'sparkles', run: () => setPresentation(!presentation()) },
      { id: 'ws-thinking', group: '偏好设置', label: thinkingEnabled() ? '关闭深度思考' : '开启深度思考', icon: 'bolt', run: () => setThinkingEnabled(!thinkingEnabled()) },
      {
        id: 'ws-share',
        group: '导出与分享',
        label: '公开只读分享',
        icon: 'share',
        run: () => {
          if (activeSession().id) setSharing(true)
          else toast('请先登录并发送第一条消息，保存会话后即可分享')
        },
      },
    )
    return actions
  })
  const requestModel = () => preferredModel(models(), authUser()?.model)
  const canUseModel = () => Boolean(requestModel()) && !savingModel()

  const renderDraft = throttle((text: string) => setDraft(text), 80)
  const renderReasoning = throttle((text: string) => setLiveReasoning(text), 80)
  const resizeThrottled = throttle((width: number, height: number) => resizeBoard(width, height), 120)

  function stopLiveTurn() {
    window.clearInterval(elapsedTimer)
    elapsedTimer = undefined
    renderDraft.clear()
    renderReasoning.clear()
    setDraft('')
    setLiveReasoning('')
    setLiveActivity(null)
    setElapsedMs(0)
    setRunning(false)
  }

  function attachmentsAt(turnIndex: number, target = activeMode()) {
    const saved = turnAttachments()[target]
    const history = messagesFor(target)
    if (!saved || saved.owner !== ownerId() || turnIndex >= history.length || history[turnIndex]?.role !== 'user') return undefined
    return saved.turns[turnIndex]
  }

  function clearTurnAttachments(target = activeMode()) {
    setTurnAttachments(current => {
      if (!current[target]) return current
      const next = { ...current }
      delete next[target]
      return next
    })
  }

  createResizeObserver(frame, (_, board) => resizeThrottled(board.clientWidth, board.clientHeight))
  createResizeObserver(() => [transcript, messagesEl], () => {
    if (!transcript.clientHeight) return
    lastBottom = transcript.scrollHeight - transcript.clientHeight
    if (followMessages) transcript.scrollTop = messagesFor(activeMode()).length ? lastBottom : 0
  })
  createAutofocus(() => (boardReady() ? inputEl : undefined))
  createShortcut(['Escape'], () => {
    if (document.querySelector('dialog[open]')) return
    if (focused()) {
      toggleFocus()
      focusButton.focus()
      return
    }
    controller?.abort()
    stopLiveTurn()
  }, { preventDefault: false })
  createShortcut(['Control', 'Enter'], () => {
    if (!focused() && !document.querySelector('dialog[open]')) void submit()
  })

  function patchSession(id: CalculatorMode, patch: Partial<ModeSession>) {
    setSessions((currentSessions) => {
      const base = normalizeSessions(currentSessions)
      return {
        ...base,
        [id]: { ...base[id], ...patch },
      }
    })
  }

  function patchWorkspace(id: CalculatorMode, patch: Partial<ModeSession>) {
    if (loggedIn()) {
      setCloudSlots((currentSlots) => ({
        ...currentSlots,
        [id]: { ...(currentSlots[id] ?? blankCloud(id)), ...patch },
      }))
      revisions.set(id, (revisions.get(id) ?? 0) + 1)
      setPendingModes((current) => ({ ...current, [id]: true }))
      persistPending(id)
      return
    }
    patchSession(id, patch)
  }

  function reportFor(target: CalculatorMode) {
    if (loggedIn()) return cloudSlots()[target]?.report ?? null
    return (sessions()[target] ?? emptySession()).report
  }

  function persistPending(target: CalculatorMode, savedUnnamed = false) {
    const owner = ownerId()
    if (!owner) return
    try {
      const slot = cloudSlots()[target]
      if (props.draftId) {
        writeDraft(owner, props.draftId, slot)
        if (!slot.id) return
      }
      writePendingCloud(owner, target, pendingModes()[target] ? slot : null, slot.id)
      if (savedUnnamed && !props.draftId) writePendingCloud(owner, target, null)
    } catch {
      setSyncNote({ ok: false, text: '本机备份失败，请保留页面并重试云端同步' })
    }
  }

  function captureWorkspace(owner = ownerId()) {
    if (!boardReady() || loadedMode !== activeMode() || loadedOwner !== owner) return
    const xml = captureBoard()
    const previous = owner ? cloudSlots()[activeMode()]?.report : sessions()[activeMode()]?.report
    if (!xml || xml === previous?.boardXml) return
    const next = { results: [], hint: '', ...previous, objects: listObjects(), boardXml: xml }
    if (owner !== ownerId()) {
      if (!owner) patchSession(activeMode(), { report: next })
      else {
        try {
          const slot = { ...cloudSlots()[activeMode()], report: next }
          if (props.draftId) writeDraft(owner, props.draftId, slot)
          else writePendingCloud(owner, activeMode(), slot)
        } catch { /* Keep the old account's in-memory copy until it is detached. */ }
      }
      return
    }
    patchWorkspace(activeMode(), { report: next })
  }

  function scheduleSync(target = activeMode()) {
    window.clearTimeout(syncTimer)
    if (!ownerId() || running()) return
    syncTimer = window.setTimeout(() => void syncCloud(target), 800)
  }

  async function syncCloud(target = activeMode(), leaving = false) {
    const owner = ownerId()
    if (!owner || !pendingModes()[target]) return
    const revision = revisions.get(target) ?? 0
    const slot = cloudSlots()[target]
    if (!slot.id && !slot.messages.some((message) => message.role === 'user' && message.content.trim())) return
    if (saving.has(target) && (!leaving || saving.get(target) === revision || !slot.id)) return
    const generation = cloudGeneration
    const unnamedNew = !slot.id && !slot.name.trim()
    saving.set(target, revision)
    setSyncing(true)
    try {
      const preview = target === loadedMode && !leaving && slot.report ? await thumbnail() : undefined
      if (owner !== ownerId()) return
      const saved = await saveCloudSession(slot, slot.messages, slot.report, owner, preview)
      if (owner !== ownerId() || generation !== cloudGeneration) {
        if (!slot.id && props.draftId) {
          const recovered = { ...(readDraft(owner, props.draftId) ?? slot), ...saved }
          writeDraft(owner, props.draftId, recovered)
          writePendingCloud(owner, target, recovered)
        }
        if (slot.id) {
          const pending = readPendingSession(owner, slot.id)
          if (pending && pending.angleUnit === slot.angleUnit && JSON.stringify([pending.input, pending.messages, pending.report]) === JSON.stringify([slot.input, slot.messages, slot.report])) {
            writePendingCloud(owner, target, null, slot.id)
          }
        }
        return
      }
      setCloudSlots((slots) => ({ ...slots, [target]: { ...slots[target], ...saved } }))
      const unchanged = revision === (revisions.get(target) ?? 0)
      setPendingModes((current) => ({ ...current, [target]: !unchanged }))
      setRetryModes((current) => ({ ...current, [target]: false }))
      persistPending(target, !slot.id)
      if (target === activeMode()) setSyncNote({ ok: unchanged, text: unchanged ? '已同步到云端' : '有新的修改待同步' })
      if (!unchanged) scheduleSync(target)
      if (props.draftId && unchanged && !running() && !leaving) props.onSessionSaved?.(saved.id)
      if (unnamedNew && !leaving && !titledSessions.has(saved.id)) {
        const firstUser = slot.messages.find((item) => item.role === 'user' && item.content.trim())
        const firstAssistant = slot.messages.find((item) => item.role === 'assistant' && item.content.trim())
        if (firstUser) {
          titledSessions.add(saved.id)
          void autoTitleSession(owner, target, saved.id, saved.name, firstUser.content, firstAssistant?.content || '')
        }
      }
    } catch (reason) {
      if (owner === ownerId() && generation === cloudGeneration) {
        setRetryModes((current) => ({ ...current, [target]: true }))
        if (target === activeMode()) setSyncNote({ ok: false, text: readableError(reason, '云端同步失败，已保留本机待同步副本') })
      }
    } finally {
      if (owner === ownerId() && generation === cloudGeneration) {
        saving.delete(target)
        setSyncing(saving.size > 0)
      }
    }
  }

  function setCloudSession(slot: CloudSession, pending: boolean) {
    const target = slot.mode
    setCloudSlots((currentSlots) => ({ ...currentSlots, [target]: slot }))
    cloudLoaded.add(target)
    if (pending) {
      setRetryModes((current) => ({ ...current, [target]: true }))
      setPendingModes((current) => ({ ...current, [target]: true }))
      if (target === activeMode()) setSyncNote({ ok: false, text: '已恢复本机待同步副本，请重试同步' })
    }
  }

  async function loadCloudMode(target: CalculatorMode) {
    if (cloudLoaded.has(target)) return
    const generation = cloudGeneration
    const owner = ownerId()
    const legacy = readPendingCloud(owner, target)
    const slot = legacy ?? await latestCloudSession(target)
    if (generation !== cloudGeneration || owner !== ownerId()) return
    if (cloudLoaded.has(target)) return
    const pending = legacy ?? (slot.id ? readPendingSession(owner, slot.id) : null)
    setCloudSession(pending ?? slot, Boolean(pending))
  }

  async function loadBoard(target: CalculatorMode) {
    const generation = ++loadGeneration
    const owner = ownerId()
    stopBoardChanges?.()
    window.clearTimeout(snapshotTimer)
    loadedMode = null
    const definition = modeDefinition(target)
    setBoardReady(false)
    setBoardError('')
    setKeyboard(false)
    if (!definition.ready || !definition.applet) {
      unmountBoard()
      return
    }
    if (!host) return
    try {
      await mountBoard(host, {
        ...definition.applet,
        coordinateSystem: target === 'geometry' ? showAxes() : undefined,
      })
      if (generation !== loadGeneration) return
      const board = frame()
      if (board) resizeBoard(board.clientWidth, board.clientHeight)
      const saved = reportFor(target)
      if (saved) {
        if (saved.boardXml) restoreBoard(saved.boardXml)
        else {
          const commands = saved.results.filter((item) => item.status === 'ok').map((item) => item.command)
          const restored = restoreCommands(commands, target, { angleUnit: unit(), enforceAngle: false })
          if (hasFailure(restored)) throw new Error('旧会话的作图未能完整恢复，请查看命令并重新作图')
        }
      }
      if (target === 'geometry' && generation === loadGeneration) setCoordinateSystem(showAxes())
      loadedOwner = owner
      loadedMode = target
      setBoardReady(true)
      const canvas = host.querySelector('canvas:not([aria-hidden=true])')
      const observer = new ResizeObserver(() => scheduleFit())
      if (canvas) observer.observe(canvas)
      const stop = onBoardChange(() => {
        window.clearTimeout(snapshotTimer)
        snapshotTimer = window.setTimeout(() => {
          if (generation !== loadGeneration || owner !== ownerId()) return
          captureWorkspace()
          scheduleSync()
        }, 250)
      })
      stopBoardChanges = () => { observer.disconnect(); stop() }
    } catch (reason) {
      if (generation !== loadGeneration) return
      setBoardError(reason instanceof Error ? reason.message : '画板加载失败')
    }
  }

  async function switchMode(next: CalculatorMode) {
    if (running() || (next === activeMode() && !props.onModeChange)) return
    if (props.onModeChange) {
      props.onModeChange(next)
      return
    }
    captureWorkspace()
    void syncCloud(activeMode())
    const generation = ++loadGeneration
    const owner = ownerId()
    stopBoardChanges?.()
    window.clearTimeout(snapshotTimer)
    window.clearTimeout(syncTimer)
    loadedMode = null
    unmountBoard()
    setBoardReady(false)
    turnGeneration += 1
    controller?.abort()
    renderDraft.clear()
    setDraft('')
    setError('')
    setSyncNote({ ok: false, text: '' })
    followMessages = true
    setRunning(false)
    setAttachments([])
    setDraggingFiles(false)
    dragDepth = 0
    setMode(next)
    props.onTrialModeChange?.(next)
    setWorkspaceReady(false)
    if (loggedIn()) {
      try {
        await loadCloudMode(next)
      } catch (reason) {
        if (generation === loadGeneration && owner === ownerId() && next === activeMode()) {
          setError(readableError(reason, '云端会话读取失败'))
        }
      }
    }
    if (generation === loadGeneration && owner === ownerId() && next === activeMode()) {
      setWorkspaceReady(true)
      await loadBoard(next)
    }
  }

  async function loadWorkspace() {
    const generation = ++loadGeneration
    const owner = ownerId()
    setWorkspaceReady(false)
    setBoardError('')
    if (owner) {
      try {
        if (props.draftId) {
          const cached = readDraft(owner, props.draftId)
          const pending = cached?.id ? readPendingSession(owner, cached.id) : null
          const slot = cached?.id
            ? pending ?? await loadCloudSession(cached.id)
            : cached ?? { ...blankCloud(props.initialMode ?? 'geometry'), name: props.initialName?.trim() || '' }
          if (generation !== loadGeneration || owner !== ownerId()) return
          setMode(slot.mode)
          setCloudSession(slot, Boolean(pending || (cached && !cached.id && cached.messages.length)))
        } else if (props.sessionId) {
          const pending = readPendingSession(owner, props.sessionId)
          const slot = pending ?? await loadCloudSession(props.sessionId)
          if (generation !== loadGeneration || owner !== ownerId()) return
          setMode(slot.mode)
          setCloudSession(slot, Boolean(pending))
        } else {
          await loadCloudMode(activeMode())
        }
      } catch (reason) {
        if (generation !== loadGeneration || owner !== ownerId()) return
        if (props.sessionId || props.draftId) {
          setBoardError('无法打开此会话，请重试或返回工作台选择其他会话')
          return
        }
        setError(readableError(reason, '云端会话读取失败'))
      }
    }
    if (generation === loadGeneration && owner === ownerId()) {
      setWorkspaceReady(true)
      try {
        const key = 'aiggb.landing-draft'
        const saved = JSON.parse(sessionStorage.getItem(key) || 'null')
        if (saved?.path === location.pathname + location.search && !props.sessionId) {
          sessionStorage.removeItem(key)
          if (typeof saved.prompt === 'string' && saved.prompt.trim()) {
            if (!owner && isCalculatorMode(saved.mode)) setMode(saved.mode)
            setInput(saved.prompt)
            inputEl?.focus()
          }
        }
      } catch { /* Storage may be unavailable. */ }
      await loadBoard(activeMode())
    }
  }

  function retryBoard() {
    if (workspaceReady()) void loadBoard(activeMode())
    else void loadWorkspace()
  }

  async function loadModels() {
    const generation = ++modelGeneration
    const owner = ownerId()
    setLoadingModels(true)
    setSavingModel(false)
    setModels([])
    const [platform, personal] = await Promise.allSettled([fetchModels(), owner ? fetchProviders() : Promise.resolve([])])
    if (generation !== modelGeneration || owner !== ownerId()) return
    setModels([
      ...(personal.status === 'fulfilled' ? personalModels(personal.value) : []),
      ...(platform.status === 'fulfilled' ? platform.value : []),
    ])
    setLoadingModels(false)
  }

  async function chooseModel(modelId: string) {
    const user = authUser()
    if (!user || running() || savingModel() || requestModel()?.id === modelId || !models().some((item) => item.id === modelId)) return
    const token = pb.authStore.token
    const generation = modelGeneration
    const isCurrent = () => generation === modelGeneration && ownerId() === user.id && pb.authStore.token === token
    setSavingModel(true)
    setError('')
    try {
      const updated = await pb.collection('users').update(user.id, { model: modelId })
      if (isCurrent()) pb.authStore.save(token, updated)
    } catch (reason) {
      if (isCurrent()) setError(readableError(reason, '模型切换失败'))
    } finally {
      if (generation === modelGeneration) setSavingModel(false)
    }
  }

  onMount(() => {
    if (loggedIn() && !localStorage.getItem('aiggb.onboarded')) {
      setGuide(0)
      localStorage.setItem('aiggb.onboarded', '1')
    }
    authSeen = pb.authStore.isValid ? pb.authStore.record?.id || '' : ''
    const stop = pb.authStore.onChange(() => {
      const next = pb.authStore.isValid ? pb.authStore.record?.id || '' : ''
      if (next === authSeen) return
      captureWorkspace(authSeen)
      authSeen = next
      cloudGeneration += 1
      loadGeneration += 1
      turnGeneration += 1
      controller?.abort()
      stopLiveTurn()
      setTurnAttachments({})
      setAttachments([])
      setDraggingFiles(false)
      dragDepth = 0
      setPreview(null)
      window.clearTimeout(snapshotTimer)
      window.clearTimeout(syncTimer)
      stopBoardChanges?.()
      loadedMode = null
      unmountBoard()
      cloudLoaded.clear()
      revisions.clear()
      saving.clear()
      setCloudSlots(emptyCloudMap())
      setPendingModes({})
      setRetryModes({})
      setSyncing(false)
      followMessages = true
      setError('')
      setBoardReady(false)
      setSyncNote({ ok: false, text: '' })
      void loadModels()
      void loadWorkspace()
    })
    onCleanup(stop)

    void loadModels()
    if (!authSeen && props.initialMode) setMode(props.initialMode)
    else if (!isCalculatorMode(mode())) setMode('geometry')
    void loadWorkspace()
  })

  function backupBeforeLeave() {
    captureWorkspace()
  }
  onMount(() => window.addEventListener('pagehide', backupBeforeLeave))

  onCleanup(() => {
    captureWorkspace(loadedOwner)
    if (loadedOwner === ownerId() && (activeSession().id || activeSession().messages.length)) void syncCloud(activeMode(), true)
    modelGeneration += 1
    turnGeneration += 1
    loadGeneration += 1
    cloudGeneration += 1
    controller?.abort()
    stopLiveTurn()
    window.clearTimeout(snapshotTimer)
    window.clearTimeout(syncTimer)
    window.removeEventListener('pagehide', backupBeforeLeave)
    stopBoardChanges?.()
    unmountBoard()
  })

  function clearConstruction(scope: ClearScope) {
    const id = activeMode()
    turnGeneration += 1
    controller?.abort()
    stopLiveTurn()
    window.clearTimeout(snapshotTimer)
    window.clearTimeout(syncTimer)
    if (modeDefinition(id).ready) {
      resetBoard()
      if (id === 'geometry') setCoordinateSystem(showAxes())
    }
    if (scope === 'board') {
      const timeline = rounds().map(round => ({ ...round, archived: true }))
      patchWorkspace(id, { report: { results: [], hint: '', objects: [], timeline } })
    } else {
      setAttachments([])
      clearTurnAttachments(id)
      patchWorkspace(id, emptySession())
      followMessages = true
    }
    setError('')
    if (scope === 'recover') setBoardReady(true)
    captureWorkspace()
    void syncCloud(id)
    if (scope === 'recover') void loadBoard(id)
  }

  function requestClear(scope: ClearScope) {
    const description = scope === 'board'
      ? '将移除画板上的所有对象。对话、草稿和命令记录会保留。'
      : '将清空当前会话的对话、草稿、命令记录和画板。'
    confirmation.ask({
      title: scope === 'board' ? '清空画板？' : '重置整个会话？',
      description: description + (activeSession().id ? '此操作会同步到云端，无法撤销。' : '此操作无法撤销。'),
      action: scope === 'session' ? '确认重置' : '确认清空',
      onConfirm: () => clearConstruction(scope),
    })
  }

  function setInput(input: string) {
    patchWorkspace(activeMode(), { input })
    scheduleSync()
  }

  function fillExample(example: string) {
    setInput(example)
    inputEl?.focus()
  }

  async function attach(files: File[]) {
    if (!files.length || attaching() || running()) return
    const generation = loadGeneration
    setAttaching(true)
    const next = [...attachments()]
    let firstError = ''
    try {
      for (const file of files) {
        if (next.length >= MAX_ATTACHMENTS) {
          firstError ||= `单轮最多添加 ${MAX_ATTACHMENTS} 个附件，已忽略超出部分。`
          break
        }
        const remainingImageSlots = Math.max(0, MAX_IMAGES - countAttachmentImages(next))
        try {
          const item = await prepareAttachment(file, { remainingImageSlots })
          if (generation !== loadGeneration) return
          next.push(item)
          setAttachments([...next])
        } catch (reason) {
          const message = reason instanceof Error ? reason.message : '无法读取所选文件，请重试。'
          firstError ||= message
        }
      }
      if (generation === loadGeneration) setError(firstError)
    } finally {
      setAttaching(false)
    }
  }

  function removeAttachment(id: string) {
    setAttachments(current => current.filter(item => item.id !== id))
  }

  async function submit() {
    const pending = attachments()
    const id = activeMode()
    const { displayText, promptText, images } = buildAttachmentPayload(pending, activeSession().input)
    const model = requestModel()
    if (!displayText || attaching() || running() || !boardReady() || !model || savingModel() || !modeDefinition(id).ready) return
    captureWorkspace()
    controller?.abort()
    const requestController = new AbortController()
    controller = requestController
    const generation = ++turnGeneration
    const owner = ownerId()
    const isCurrent = () => generation === turnGeneration && owner === ownerId() && id === activeMode()
    const turnIndex = activeSession().messages.length
    const history: ChatTurn[] = [...activeSession().messages, { role: 'user', content: displayText }]
    const turn = history.filter(message => message.role === 'user').length
    const previousRounds = rounds()
    const batches: CommandRound['batches'] = []
    const turnUnit = unit()
    const turnStartedAt = Date.now()
    const payloadMessages: ChatTurn[] = pending.length
      ? [...history.slice(0, -1), { role: 'user' as const, content: promptText, ...(images.length ? { images } : {}) }]
      : history
    let streamedText = ''
    let streamedReasoning = ''
    let finishedMeta: { reasoning: string; durationMs: number; steps: string[] } | undefined
    let completed = false
    userToggledThinking = false
    if (pending.length) {
      setTurnAttachments(current => {
        const existing = current[id]?.owner === owner ? current[id]!.turns : {}
        return { ...current, [id]: { owner, turns: { ...existing, [turnIndex]: pending } } }
      })
      setAttachments([])
    }
    patchWorkspace(id, { messages: history, input: '', ...(id === 'scientific' ? { angleUnit: turnUnit } : {}) })
    setDraft('')
    setLiveReasoning('')
    setLiveActivity({ phase: 'thinking', label: thinkingEnabled() ? '正在深度思考…' : '正在分析题目…', steps: [] })
    setLiveThinkingOpen(true)
    setElapsedMs(0)
    window.clearInterval(elapsedTimer)
    elapsedTimer = window.setInterval(() => {
      if (isCurrent()) setElapsedMs(Date.now() - turnStartedAt)
    }, 200)
    setError('')
    setSyncNote({ ok: false, text: '' })
    setFollowUpHint(false)
    setRunning(true)

    try {
      const answer = await runTurn({
        mode: id,
        angleUnit: turnUnit,
        model: model.id,
        thinking: thinkingEnabled(),
        connection: model.connection,
        messages: payloadMessages,
        previousResults: activeSession().report?.results,
        signal: requestController.signal,
        onText: (text) => {
          if (!isCurrent() || requestController.signal.aborted) return
          streamedText = text
          if (text.trim() && !userToggledThinking) setLiveThinkingOpen(false)
          renderDraft(text)
        },
        onReasoning: (reasoningText) => {
          if (!isCurrent() || requestController.signal.aborted) return
          streamedReasoning = reasoningText
          renderReasoning(reasoningText)
        },
        onActivity: (activity) => {
          if (!isCurrent() || requestController.signal.aborted) return
          setLiveActivity(activity)
          if (activity.phase === 'answering' && !userToggledThinking) setLiveThinkingOpen(false)
        },
        onFinish: (meta) => {
          finishedMeta = meta
        },
        onReport: (next) => {
          if (!isCurrent() || requestController.signal.aborted) return
          const boardXml = captureBoard()
          batches.push(next.results)
          const timeline = [{ turn, batches: [...batches] }, ...previousRounds]
          patchWorkspace(id, { report: { ...next, timeline, ...(boardXml ? { boardXml } : {}) } })
        },
      })
      if (!isCurrent()) return
      requestController.signal.throwIfAborted()
      const durationMs = finishedMeta?.durationMs ?? Math.max(100, Date.now() - turnStartedAt)
      const reasoning = finishedMeta?.reasoning || streamedReasoning.trim()
      const steps = finishedMeta?.steps?.length ? finishedMeta.steps : undefined
      const finalMessages: ChatTurn[] = [
        ...history,
        {
          role: 'assistant',
          content: answer || (id === 'scientific' || id === 'probability' || id === 'cas' ? '计算已完成。' : '作图已执行。'),
          ...(reasoning ? { reasoning } : {}),
          ...(steps ? { steps } : {}),
          durationMs,
        },
      ]
      patchWorkspace(id, { messages: finalMessages, input: '' })
      scheduleFit()
      completed = true
    } catch (reason) {
      if (!isCurrent()) return
      if (!requestController.signal.aborted) {
        const message = reason instanceof Error ? reason.message : '模型请求失败'
        setError(images.length
          ? '识图失败，请切换到支持图片和工具调用的模型。' + message
          : message)
      }
    } finally {
      if (isCurrent()) {
        window.clearInterval(elapsedTimer)
        elapsedTimer = undefined
        renderDraft.clear()
        renderReasoning.clear()
        if (!completed && streamedText.trim()) {
          patchWorkspace(id, {
            messages: [
              ...history,
              {
                role: 'assistant',
                content: streamedText,
                ...(streamedReasoning.trim() ? { reasoning: streamedReasoning.trim() } : {}),
                durationMs: Math.max(100, Date.now() - turnStartedAt),
              },
            ],
          })
        }
        setDraft('')
        setLiveReasoning('')
        setLiveActivity(null)
        setElapsedMs(0)
        captureWorkspace()
        setRunning(false)
        void syncCloud(id)
      }
    }
  }

  function onBoardWheel(event: WheelEvent) {
    const canvas = event.target
    if (!(canvas instanceof HTMLCanvasElement) || !canvas.closest('.EuclidianPanel')) return
    if (event.defaultPrevented || !event.cancelable || !event.deltaY || event.shiftKey || event.metaKey || event.ctrlKey) return
    // GeoGebra accepts Shift+wheel without focus. Retry only an unhandled scroll so the composer keeps focus.
    const handled = !canvas.dispatchEvent(new WheelEvent('wheel', {
      bubbles: true, cancelable: true, shiftKey: true, altKey: event.altKey,
      clientX: event.clientX, clientY: event.clientY, deltaY: event.deltaY, deltaMode: event.deltaMode,
    }))
    if (handled) event.preventDefault()
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Enter' && !event.isComposing && !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault()
      void submit()
    }
  }

  function refreshView() {
    requestAnimationFrame(() => {
      if (!host?.isConnected || !boardReady()) return
      resizeBoard(host.clientWidth, host.clientHeight)
      if (activeMode() === 'geometry') setCoordinateSystem(showAxes())
    })
  }

  function toggleFocus() {
    setFocused(!focused())
    refreshView()
  }

  function resizeConversation(share: number) {
    setConversationShare(Math.min(maximumConversationShare, Math.max(minimumConversationShare, share)))
  }

  function resizeWithKeyboard(event: KeyboardEvent) {
    switch (event.key) {
      case 'ArrowLeft': resizeConversation(conversationShare() - 2); break
      case 'ArrowRight': resizeConversation(conversationShare() + 2); break
      case 'Home': resizeConversation(minimumConversationShare); break
      case 'End': resizeConversation(maximumConversationShare); break
      default: return
    }
    event.preventDefault()
  }

  function finishGuide() {
    setGuide(-1)
  }

  async function autoTitleSession(owner: string, target: CalculatorMode, sessionId: string, initialName: string, prompt: string, reply: string) {
    const generated = await generateCloudSessionTitle(prompt, reply, target)
    if (!generated || generated === initialName || owner !== ownerId() || renamedSessions.has(sessionId)) return
    const currentSlot = cloudSlots()[target]
    if (currentSlot?.id === sessionId && currentSlot.name !== initialName) return
    try {
      await pb.collection('sessions').update(sessionId, { name: generated })
      if (owner !== ownerId() || renamedSessions.has(sessionId)) return
      setCloudSlots((slots) => {
        const slot = slots[target]
        if (slot?.id !== sessionId || slot.name !== initialName) return slots
        return { ...slots, [target]: { ...slot, name: generated } }
      })
      if (cloudSlots()[target]?.id === sessionId && cloudSlots()[target]?.name === generated) persistPending(target)
      sessionsChanged()
    } catch { /* Keep the local fallback title silently. */ }
  }

  async function rename(value: string) {
    const name = value.trim()
    const session = activeSession()
    const mode = activeMode()
    if (!name || name === shownName()) { setEditingName(false); return }
    try {
      if (session.id) {
        renamedSessions.add(session.id)
        await pb.collection('sessions').update(session.id, { name })
      }
      setCloudSlots(slots => ({ ...slots, [mode]: { ...slots[mode], name } }))
      persistPending(mode)
      sessionsChanged()
      setEditingName(false)
      toast('已重命名为“' + name + '”')
    } catch (error) { toast(readableError(error, '重命名失败')) }
  }

  async function saveFile(format: string) {
    const name = shownName()
    try {
      captureWorkspace()
      if (format === 'JSON') return downloadJson(name + '.json', sessionExport({ ...activeSession() }))
      const link = document.createElement('a')
      link.download = name + '.' + format.toLowerCase()
      if (format === 'SVG') {
        link.href = URL.createObjectURL(new Blob([await exportSvg()], { type: 'image/svg+xml' }))
        link.click()
        window.setTimeout(() => URL.revokeObjectURL(link.href), 1000)
        return
      }
      const png = exportPng()
      if (!png && format === 'PNG') throw new Error('此画板没有可导出的图像')
      if (format === 'PNG') { link.href = png; link.click(); return }
      const sheet = document.createElement('section')
      sheet.className = 'handout'
      const title = document.createElement('h1')
      title.textContent = name
      sheet.append(title)
      messagesEl.querySelectorAll('article').forEach(item => sheet.append(item.cloneNode(true)))
      if (png) {
        const image = new Image()
        image.src = png
        await image.decode()
        sheet.append(image)
      }
      document.body.append(sheet)
      try { window.print() } finally { sheet.remove() }
    } catch (error) { toast(readableError(error, '导出失败，请重试')) }
  }

  const exportButtons = () => <>
    <For each={['PNG', 'SVG', 'PDF', 'JSON']}>{(format, index) =>
      <button type="button" disabled={!boardReady() || running()} onClick={() => void saveFile(format)}>
        <Icon name={format === 'PDF' ? 'file-text' : 'download'} />
        导出{['图片', '矢量图', '讲义', '会话数据'][index()]} ({format})
      </button>}</For>
    <Show when={!boardReady() || running()}>
      <p class="menu-hint">{running() ? '正在生成中，完成后可导出' : '画板就绪后可导出图像与数据'}</p>
    </Show>
  </>
  const shareButton = () => <button type="button" class="btn ghost" onClick={() => {
    if (activeSession().id) setSharing(true)
    else toast('请先登录并发送第一条消息，保存会话后即可分享')
  }}><Icon name="share" /><span>分享</span></button>

  const emptyConversation = () => workspaceReady() && messagesFor(activeMode()).length === 0 && !running() && !draft()
  const showExamples = () => emptyConversation() && !activeSession().id && !activeSession().input.trim()

  return (
    <div class="shell workbench" data-presentation={presentation()} classList={{ 'board-focused': focused() }} data-mode={activeMode()}>
      <AccountBar workbenchMode={activeMode()} sessionId={activeSession().id}>
        <div class="workspace-head">
          <div class="workspace-identity">
            <Show when={loggedIn()} fallback={<h1>{current().title}</h1>}>
              <Show when={!editingName()} fallback={
                <input aria-label="会话名称" maxlength={80} value={shownName()} ref={el => queueMicrotask(() => el.select())}
                  onKeyDown={event => {
                    if (event.isComposing) return
                    if (event.key === 'Escape') { event.stopPropagation(); setEditingName(false) }
                    if (event.key === 'Enter') void rename(event.currentTarget.value)
                  }} />
              }>
                <div class="session-title">
                  <h1 class="session-name" title={shownName()} onDblClick={() => setEditingName(true)}><span class="visually-hidden">当前会话 </span>{shownName()}</h1>
                  <button type="button" class="rename-trigger" aria-label="重命名会话" title="重命名会话" disabled={syncing() || running()} onClick={() => setEditingName(true)}><Icon name="pencil" /></button>
                </div>
              </Show>
            </Show>
            <Show when={syncNote().text}>
              <p class="sync-note" title={syncNote().text} classList={{ ok: syncNote().ok, bad: !syncNote().ok }}>
                <span class="sync-dot" aria-hidden="true" />
                {syncNote().text}
              </p>
            </Show>
            <Show when={loggedIn() && pendingModes()[activeMode()] && retryModes()[activeMode()]}>
              <button class="btn ghost" type="button" disabled={running() || syncing()} onClick={() => { captureWorkspace(); void syncCloud() }}>
                {syncing() ? '同步中…' : '重试同步'}
              </button>
            </Show>
          </div>
          <div class="file-actions wide-only">
            <MenuButton class="exports" label="导出" trigger={<>导出 <Icon name="caret-down" /></>}>{exportButtons()}</MenuButton>
            {shareButton()}
          </div>
          <Show when={!props.onModeChange}>
            <nav class="modes" aria-label="计算器模式">
              <For each={modeList}>{(item) => (
                <button type="button" classList={{ active: activeMode() === item.id }} aria-pressed={activeMode() === item.id}
                  disabled={running()} onClick={() => void switchMode(item.id)}>{item.label}</button>
              )}</For>
            </nav>
          </Show>
          <nav class="session-modes" classList={{ 'guest-actions': !props.onModeChange }} aria-label="会话模块">
              <span class="mode-badge"><Icon name={current().icon} />{activeMode() === 'cas' ? '符号计算（CAS）' : current().label}</span>
              <MenuButton class="new-module" label={loggedIn() ? '＋ 新建与更多' : '更多操作'} disabled={running() || !workspaceReady()}
                trigger={<><span aria-hidden="true">＋</span><span class="wide-only">新建</span><span class="small-only">更多</span><Icon name="caret-down" /></>}>
                <p>{loggedIn() ? '新建会话' : '切换模块'}</p>
                <For each={modeList}>{(item) => (
                  <button type="button" onClick={() => void switchMode(item.id)}><Icon name={item.icon} />{item.id === 'cas' ? '符号计算（CAS）' : item.label}
                    <Show when={activeMode() === item.id}><small class="settings-badge">当前</small></Show></button>
                )}</For>
                <div class="small-only">
                  {exportButtons()}{shareButton()}
                  <a href="/settings/models">模型偏好</a>
                </div>
              </MenuButton>
          </nav>
        </div>
      </AccountBar>

      <nav class="mobile-work-tabs" aria-label="工作区视图">
        <button type="button" class="btn ghost" classList={{ active: mobileView() === 'chat' }} aria-pressed={mobileView() === 'chat'} onClick={() => setMobileView('chat')}><Icon name="chat-circle-text" />对话</button>
        <button type="button" class="btn ghost" classList={{ active: mobileView() === 'board' }} aria-pressed={mobileView() === 'board'} onClick={() => { setMobileView('board'); refreshView() }}><Icon name="squares-four" />画板</button>
      </nav>
      <main id="main-content" class="workspace" data-mobile={mobileView()} tabIndex={-1}
        style={{ '--conversation-share': String(conversationShare() / 100) }}>
        <section id="workspace-conversation" class="conversation" aria-labelledby="conversation-title">
          <h2 id="conversation-title" class="conversation-heading"><Icon name="chat-circle-text" />与数学助手对话</h2>
          <div class="conversation-content" classList={{ 'is-empty': emptyConversation() }}>
            <div class="transcript-wrap">
              <div class="transcript" ref={transcript} onClick={onMarkdownClick} onScroll={() => {
              // A queued scroll event can run just after the next chunk changed the layout.
              if (!transcript.clientHeight) return
              const gap = lastBottom - transcript.scrollTop
              followMessages = gap <= 64
              setShowJumpBottom(gap > 140)
            }}>
              <Show when={emptyConversation()}>
                <div class="welcome">
                  <h3>今天，想探索什么？</h3>
                  <p class="lede">{activeSession().id ? '在下方输入问题，继续使用当前会话。' : current().empty}</p>
                </div>
              </Show>

              <Show when={showExamples()}>
                <div class="example-picker">
                  <h3>试试示例问题</h3>
                  <div class="examples">
                    <For each={current().examples}>
                      {(example) => <button type="button" title={example} onClick={() => fillExample(example)}><Icon name={current().icon} /><span>{example}</span></button>}
                    </For>
                  </div>
                </div>
              </Show>
              <div class="message-list" ref={messagesEl}>
                <For each={messagesFor(activeMode())}>{(message, index) => (
                  <article class={message.role}>
                    <Show when={message.role === 'assistant'} fallback={
                      <>
                        <Show when={attachmentsAt(index())}>{(items) => (
                          <AttachmentList
                            items={items()}
                            compact
                            onPreview={(list, itemIndex) => setPreview({ items: list, index: itemIndex })}
                          />
                        )}</Show>
                        <p>{message.content}</p>
                      </>
                    }>
                      <AssistantReply text={assistantText(message.content)} reasoning={message.reasoning} steps={message.steps} durationMs={message.durationMs} />
                      <div class="result-actions">
                        <Show when={drawingAt(index())}>{commands => <>
                          <small class="result-status">{activeMode() === 'probability' ? '分布与概率已更新' : ['scientific', 'cas'].includes(activeMode()) ? '计算已完成' : '图形已绘制'}</small>
                          <button type="button" class="btn" disabled={!boardReady()} onClick={() => {
                            setMobileView('board')
                            refreshView()
                            highlightObjects(commands().flatMap(item => item.labels ?? []))
                            window.clearTimeout(highlightTimer)
                            highlightTimer = window.setTimeout(() => highlightObjects([]), 1500)
                          }}><Icon name="crosshair" /><span class="wide-only">定位到画板图形</span><span class="small-only">查看画板</span></button>
                          <button class="btn ghost" type="button" onClick={beginFollowUp}><Icon name="pencil" />继续修改</button>
                        </>}</Show>
                        <button type="button" class="btn ghost result-copy" aria-label="复制解答" title="复制 Markdown / LaTeX" onClick={() => void copyReply(assistantText(message.content), index())}>
                          <Icon name={copiedReply() === index() ? 'check' : 'copy'} />
                          <span>{copiedReply() === index() ? '已复制' : '复制解答'}</span>
                        </button>
                      </div>
                    </Show>
                  </article>
                )}</For>
                <Show when={running() || draft()}>
                  <article class="assistant" aria-label="数学助手">
                    <AssistantReply text={draft()} reasoning={liveReasoning()} durationMs={elapsedMs()} live={running()} activity={liveActivity()}
                      open={liveThinkingOpen()} onToggle={open => { if (open !== liveThinkingOpen()) { userToggledThinking = true; setLiveThinkingOpen(open) } }} />
                  </article>
                </Show>
                <Show when={!loadingModels() && !savingModel() && !requestModel()}>
                  <p class="model-hint">
                    {loggedIn()
                      ? (models().length ? '请先选择一个模型。' : <>请在 <a href="/settings/models">模型偏好</a> 中添加供应商并选择模型。</>)
                      : <>你可以直接使用画板，也可以<a href="/login">登录</a>后配置自己的数学助手。</>}
                  </p>
                </Show>
              </div>
              </div>
              <Show when={showJumpBottom()}>
                <button type="button" class="jump-bottom-btn" onClick={jumpToBottom}>
                  <Icon name="arrow-down" />回到最新消息
                </button>
              </Show>
            </div>

            <form
              class="composer"
              classList={{ 'is-dragging': draggingFiles() }}
              onDragEnter={(event) => {
                if (running() || !workspaceReady()) return
                if (!event.dataTransfer?.types?.includes('Files')) return
                event.preventDefault()
                dragDepth += 1
                setDraggingFiles(true)
              }}
              onDragOver={(event) => {
                if (running() || !workspaceReady()) return
                if (!event.dataTransfer?.types?.includes('Files')) return
                event.preventDefault()
                event.dataTransfer.dropEffect = 'copy'
              }}
              onDragLeave={() => {
                if (dragDepth > 0 && --dragDepth === 0) setDraggingFiles(false)
              }}
              onDrop={(event) => {
                event.preventDefault()
                dragDepth = 0
                setDraggingFiles(false)
                if (running() || !workspaceReady()) return
                const files = event.dataTransfer?.files ? Array.from(event.dataTransfer.files) : []
                if (files.length) void attach(files)
              }}
              onSubmit={(event) => {
                event.preventDefault()
                void submit()
              }}
            >
              <label class="visually-hidden" for="math-prompt">描述你的问题</label>
              <Show when={workspaceReady() && activeMode() === 'scientific'}>
                <p class="meta">当前单位为{unit() === 'radian' ? '弧度' : '角度'}</p>
              </Show>
              <Show when={error()}>
                <div class="composer-error" role="alert">
                  <Icon name="alert" />
                  <span>{error()}</span>
                  <button type="button" aria-label="关闭提示" onClick={() => setError('')}><Icon name="x" /></button>
                </div>
              </Show>
              <Show when={followUpHint()}>
                <div class="followup-chip">
                  <Icon name="sparkles" />
                  <span>继续针对当前图形提问或微调</span>
                  <button type="button" aria-label="收起提示" onClick={() => setFollowUpHint(false)}><Icon name="x" /></button>
                </div>
              </Show>
              <Show when={current().ready && !boardReady()}>
                <div class="composer-board-status">
                  <p id="composer-board-status" class="meta" role={boardError() ? 'alert' : 'status'}>
                    {boardError() ? '画板加载失败，请重试加载。' : '正在准备画板，就绪后即可发送。'}
                  </p>
                  <Show when={boardError()}>
                    <button class="btn ghost small-only" type="button" onClick={retryBoard}>重新加载画板</button>
                  </Show>
                </div>
              </Show>
              <fieldset disabled={running() || !workspaceReady()} class="question-input">
                <QuestionTools mode={activeMode()} prompt={activeSession().input} fill={fillExample} attach={attach} error={setError} />
              </fieldset>
              <Show when={draggingFiles()}>
                <p class="composer-drop-hint" role="status">松开即可添加到本轮附件（支持图片、PDF 及文本文件）</p>
              </Show>
              <Show when={attaching()}>
                <p class="attachment-status" role="status">正在处理附件…</p>
              </Show>
              <Show when={attachments().length > 0}>
                <AttachmentList
                  items={attachments()}
                  removable
                  disabled={running()}
                  onRemove={removeAttachment}
                  onPreview={(list, itemIndex) => setPreview({ items: list, index: itemIndex })}
                />
              </Show>
              <textarea
                onPaste={event => {
                  const files = event.clipboardData?.files?.length
                    ? Array.from(event.clipboardData.files)
                    : Array.from(event.clipboardData?.items ?? [])
                        .filter(item => item.kind === 'file')
                        .map(item => item.getAsFile())
                        .filter((file): file is File => Boolean(file))
                  if (files.length) {
                    event.preventDefault()
                    void attach(files)
                  }
                }}
                id="math-prompt"
                ref={inputEl}
                rows={2}
                value={activeSession().input}
                placeholder={current().placeholder}
                aria-describedby={current().ready && !boardReady() ? 'composer-board-status' : undefined}
                disabled={running() || !workspaceReady()}
                onInput={(event) => setInput(event.currentTarget.value)}
                onKeyDown={onKeyDown}
              />
              <div class="composer-actions">
                <div class="composer-controls">
                  <div class="model-slot">
                    <Show when={loggedIn() && models().length > 0} fallback={
                      <p class="meta" title={requestModel()?.label}>{loadingModels() ? '正在读取模型…' : requestModel()?.label ?? '模型未配置'}</p>
                    }>
                      <ModelPicker models={models()} selected={requestModel()} disabled={running() || savingModel()}
                        saving={savingModel()} onSelect={(id) => void chooseModel(id)} />
                    </Show>
                  </div>
                  <button type="button" class="btn ghost thinking-toggle" aria-pressed={thinkingEnabled()}
                    disabled={running()} title="开启后释放模型深度思考能力；关闭可加快简单作图并使用低温度"
                    onClick={() => setThinkingEnabled(!thinkingEnabled())}>
                    深度思考
                  </button>
                </div>
                <Show when={running()} fallback={
                <button
                  type="submit" class="btn composer-send" aria-label={current().submitLabel} title="Enter 发送，Shift + Enter 换行"
                  disabled={running() || !boardReady() || !canUseModel() || !current().ready || attaching() || (!attachments().length && !activeSession().input.trim())}
                >
                  <Icon name="arrow-right" />
                </button>
                }>
                  <button type="button" class="btn composer-stop" onClick={() => { controller?.abort(); stopLiveTurn() }}>停止</button>
                </Show>
              </div>
              <p class="key-hint"><span class="wide-only">Enter 发送 · Shift+Enter 换行 · Esc 停止</span><span class="small-only">点击右侧按钮发送</span></p>
            </form>
          </div>
        </section>

        <div class="workspace-divider" role="separator" tabIndex={0} aria-orientation="vertical"
          aria-label="调整对话与画板宽度" aria-controls="workspace-conversation"
          aria-valuemin={minimumConversationShare} aria-valuemax={maximumConversationShare}
          aria-valuenow={Math.round(conversationShare())} aria-valuetext={`对话宽度 ${Math.round(conversationShare())}%`}
          title="拖动或使用左右方向键调整宽度"
          onPointerDown={(event) => {
            if (!event.isPrimary || event.button !== 0) return
            const divider = event.currentTarget
            event.preventDefault()
            dividerGrabOffset = event.clientX - divider.getBoundingClientRect().left
            divider.setPointerCapture(event.pointerId)
            divider.focus({ preventScroll: true })
          }}
          onPointerMove={(event) => {
            const divider = event.currentTarget
            if (!divider.hasPointerCapture(event.pointerId)) return
            const bounds = divider.parentElement!.getBoundingClientRect()
            const width = bounds.width - divider.offsetWidth
            if (width > 0) resizeConversation((event.clientX - bounds.left - dividerGrabOffset) / width * 100)
          }}
          onKeyDown={resizeWithKeyboard}
        />

        <section class="stage" classList={{ 'soft-canvas': softCanvas(), 'invert-canvas': invertCanvas() }} aria-labelledby="board-title">
          <div class="stage-tools">
            <h2 id="board-title" class="stage-label"><Icon name={current().icon} />GeoGebra 画板</h2>
            <Show when={activeMode() === 'geometry'}>
              <button
                type="button"
                class="btn ghost"
                classList={{ active: showAxes() }}
                aria-pressed={showAxes()}
                aria-label={showAxes() ? '隐藏坐标系' : '显示坐标系'}
                title={showAxes() ? '隐藏坐标系' : '显示坐标系'}
                disabled={!boardReady()}
                onClick={() => {
                  const next = !showAxes()
                  setShowAxes(next)
                  setCoordinateSystem(next)
                }}
              >
                <Icon name="axes" /><span>坐标系</span>
              </button>
            </Show>
            <Show when={activeMode() === 'scientific'}>
              <button
                type="button"
                class="btn ghost"
                classList={{ active: unit() === 'radian' }}
                aria-pressed={unit() === 'radian'}
                disabled={running() || !workspaceReady()}
                onClick={() => {
                  const next = unit() === 'radian' ? 'degree' : 'radian'
                  if (!loggedIn()) setAngleUnit(next)
                  patchWorkspace('scientific', { angleUnit: next })
                  scheduleSync()
                }}
              >
                {unit() === 'radian' ? '弧度制（rad）' : '角度制（°）'}
              </button>
            </Show>
            <Show when={hasGraphics()}>
              <button type="button" class="btn ghost" aria-label="图形居中适配" title="图形居中适配"
                disabled={!boardReady()} onClick={() => fitBoard()}>
                <Icon name="fit" /><span>适配</span>
              </button>
            </Show>
            <button type="button" class="btn ghost focus-board" ref={focusButton} aria-pressed={focused()}
              aria-label={focused() ? '退出专注' : '专注画板'} title={focused() ? '退出专注 (Esc)' : '专注画板'}
              onClick={toggleFocus}>
              <Icon name={focused() ? 'collapse' : 'expand'} /><span>{focused() ? '退出专注' : '专注'}</span>
            </button>
            <MenuButton class="board-options" label="画板选项" trigger={<><Icon name="more" /><span class="small-only">选项</span></>}>
              <button type="button" disabled={!boardReady()} aria-pressed={keyboard()} onClick={() => {
                setKeyboard(!keyboard())
                setKeyboardOnFocus(keyboard())
              }}>输入时显示软键盘</button>
              <button type="button" aria-pressed={presentation()} onClick={() => setPresentation(!presentation())}>投屏大字号模式</button>

              <button type="button" class="night-option" aria-pressed={softCanvas()} onClick={() => { setSoftCanvas(!softCanvas()); if (!softCanvas()) return; setInvertCanvas(false) }}>夜间柔和画布</button>
              <button type="button" class="night-option" aria-pressed={invertCanvas()} onClick={() => { setInvertCanvas(!invertCanvas()); if (!invertCanvas()) return; setSoftCanvas(false) }}>黑板反色护眼</button>
              <button type="button" disabled={running() || !boardReady()} onClick={() => requestClear('board')}>清空画板<small>仅清除图形对象，保留对话与步骤记录</small></button>
              <button type="button" class="board-clear" disabled={running() || !boardReady()} onClick={() => requestClear('session')}>重置会话<small>清空对话、草稿与画板图形，需二次确认</small></button>
            </MenuButton>
          </div>
          <div class="board-frame" ref={setFrame}>
            <div class="board-host" ref={host} onWheel={onBoardWheel} onPointerDown={event => {
              const handle = (event.target as Element).closest('.gwt-SplitLayoutPanel-VDragger')
              handle?.closest('.portrait')?.classList.add('expanded-tools')
            }} />
            <Show when={current().ready && !boardReady()}>
              <div class="board-state">
                <Show when={!boardError()}><div class="skeleton" /><div class="skeleton short" /></Show>
                <p>{boardError() || '正在加载画板…'}</p>
                <Show when={boardError()}>
                  <button class="btn ghost" type="button" onClick={retryBoard}>重新加载</button>
                  <Show when={getApi()}>
                    <button class="btn ghost" type="button" onClick={() => requestClear('recover')}>清空并重新开始</button>
                  </Show>
                </Show>
              </div>
            </Show>
            <Show when={!current().ready}>
              <p class="board-state">这一模式的计算器将在后续步骤接入。几何画板里的作图会保留。</p>
            </Show>
          </div>

          <CommandLog label={current().logLabel} rounds={rounds()} messages={messagesFor(activeMode())}
            objectCount={activeSession().report?.objects?.length ?? 0} preview={hasGraphics() && boardReady()} />
        </section>
      </main>
      <Show when={guide() >= 0}>
        <aside class="tour" data-step={guide()} aria-label="新手引导">
          <div class="tour-head">
            <span class="tour-dots" aria-hidden="true">
              <For each={steps}>{(_, i) => <i classList={{ active: i() === guide() }} />}</For>
            </span>
            <small>{guide() + 1} / 3</small>
          </div>
          <p>{steps[guide()]}</p>
          <div class="tour-actions">
            <button class="btn ghost" type="button" onClick={finishGuide}>跳过</button>
            <button class="btn" type="button" onClick={() => guide() === 2 ? finishGuide() : setGuide(guide() + 1)}>{guide() === 2 ? '完成' : '下一步'}</button>
          </div>
        </aside>
      </Show>
      <Show when={sharing() && activeSession().id}>{id => <Share id={id()} close={() => setSharing(false)} />}</Show>
      <AttachmentPreviewModal state={preview()} onClose={() => setPreview(null)} />
      {confirmation.dialog}
      <footer class="workspace-footer"><span>{loggedIn() ? (activeSession().id ? '登录会话 · 自动保存到云端' : '本机草稿 · 发送消息后保存到云端') : '访客模式 · 会话保存在本机'}</span></footer>
    </div>
  )
}
