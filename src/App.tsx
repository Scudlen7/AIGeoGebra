import { createAutofocus } from '@solid-primitives/autofocus'
import { createShortcut } from '@solid-primitives/keyboard'
import { createResizeObserver } from '@solid-primitives/resize-observer'
import { throttle } from '@solid-primitives/scheduled'
import { makePersisted } from '@solid-primitives/storage'
import { For, Show, createEffect, createMemo, createSignal, on, onCleanup, onMount, type Signal } from 'solid-js'
import { AttachmentPreviewModal, type AttachmentPreviewState } from './AttachmentStrip'
import type { ComposerAttachment } from './attachments'
import { registerPaletteActions, type PaletteAction } from './CommandPalette'
import { Icon } from './Icon'
import { Share } from './Share'
import { emptyCloudMap, persistCloudSlot, renameWorkspaceSession, runAutoTitle, syncCloudSlot } from './workspace-cloud'
import { exportWorkspaceFile, workspaceExports } from './workspace-export'
import { attachWorkspaceFiles, executeWorkspaceTurn } from './workspace-turn'
import { WorkspaceComposer } from './WorkspaceComposer'
import { WorkspaceHeader } from './WorkspaceHeader'
import { WorkspaceStage } from './WorkspaceStage'
import { WorkspaceTranscript } from './WorkspaceTranscript'
import { blankCloud, fetchModels, latestCloudSession, loadCloudSession, readableError, type CloudSession, type PublicModel } from './api'
import { captureBoard, commandTargets, fitBoard, highlightObjects, listObjects, mountBoard, onBoardChange, resetBoard, resizeBoard, restoreBoard, restoreCommands, scheduleFit, setCoordinateSystem, unmountBoard, visibleObjectNames } from './board'
import { hasFailure, hasUndefinedValue } from './board-exec'
import { createConfirmation } from './confirmation'
import { isCalculatorMode, modeDefinition } from './modes'
import { probabilitySelection } from './probability'
import { authUser, loggedIn, pb } from './pb'
import { fetchProviders, personalModels, preferredModel } from './providers'
import { boardContent, emptySession, emptySessions, migrateLegacyStorage, modeStorageKey, normalizeSessions, readDraft, readPendingCloud, readPendingSession, rememberBoard, sessionStorageKey, writeDraft, writePendingCloud } from './session'
import type { AngleUnit, CalculatorMode, CommandRound, ModeSession, SessionMap, TurnActivity } from './types'

const MIN_SHARE = 30
const MAX_SHARE = 65
const DEFAULT_SHARE = 36
const TOUR_STEPS = ['在下方输入中文数学题。', '在右侧或「画板」页查看结果，也可以直接操作 GeoGebra。', '从「导出」或「更多」下载讲义。会话保存到云端后即可分享。']

type ClearScope = 'board' | 'session' | 'recover'
type ModeTurnAttachments = { owner: string; turns: Record<number, ComposerAttachment[]> }

export function App(props: {
  sessionId?: string
  draftId?: string
  initialMode?: CalculatorMode
  initialName?: string
  onSessionSaved?: (id: string) => void
  onModeChange?: (mode: CalculatorMode) => void
  onTrialModeChange?: (mode: CalculatorMode) => void
}) {
  migrateLegacyStorage()
  const [loadingModels, setLoadingModels] = createSignal(true)
  const [savingModel, setSavingModel] = createSignal(false)
  const [models, setModels] = createSignal<PublicModel[]>([])
  const [boardReady, setBoardReady] = createSignal(false)
  const [boardError, setBoardError] = createSignal('')
  const [boardNotice, setBoardNotice] = createSignal('')
  const [workspaceReady, setWorkspaceReady] = createSignal(false)
  const [mode, setMode] = makePersisted<CalculatorMode, Signal<CalculatorMode>>(createSignal<CalculatorMode>('geometry'), { name: modeStorageKey })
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
  const [conversationShare, setConversationShare] = makePersisted<number, Signal<number>>(createSignal(DEFAULT_SHARE), {
    name: 'aiggb.conversation-share',
    deserialize: (data) => {
      const share = Number(data)
      return share >= MIN_SHARE && share <= MAX_SHARE ? share : DEFAULT_SHARE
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
  const [keyboard, setKeyboard] = createSignal(false)
  const [softCanvas, setSoftCanvas] = makePersisted<boolean, Signal<boolean>>(createSignal(false), { name: 'aiggb.soft-canvas' })
  const [invertCanvas, setInvertCanvas] = makePersisted<boolean, Signal<boolean>>(createSignal(false), { name: 'aiggb.invert-canvas' })
  const [followUpHint, setFollowUpHint] = createSignal(false)
  const [showJumpBottom, setShowJumpBottom] = createSignal(false)
  const [copiedReply, setCopiedReply] = createSignal<number | null>(null)
  const [frame, setFrame] = createSignal<HTMLDivElement>()
  const [showAxes, setShowAxes] = makePersisted<boolean, Signal<boolean>>(createSignal(false), { name: 'aiggb.axes' })
  const [angleUnit, setAngleUnit] = makePersisted<AngleUnit, Signal<AngleUnit>>(createSignal<AngleUnit>('degree'), { name: 'aiggb.angle' })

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
  let initialXml: string | null = null
  let stopBoardChanges: (() => void) | undefined
  let snapshotTimer: number | undefined
  let syncTimer: number | undefined
  let replyCopyTimer: number | undefined
  let userToggledThinking = false
  const cloudLoaded = new Set<CalculatorMode>()
  const revisions = new Map<CalculatorMode, number>()
  const saving = new Map<CalculatorMode, number>()
  const titledSessions = new Set<string>()
  const renamedSessions = new Set<string>()

  const ownerId = () => (loggedIn() ? authUser()!.id : '')
  const activeMode = (): CalculatorMode => (isCalculatorMode(mode()) ? mode() : 'geometry')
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
  const currentMessages = createMemo(() => messagesFor(activeMode()))
  const currentReport = createMemo(() => activeSession().report)
  const rounds = createMemo<CommandRound[]>(() => {
    const report = currentReport()
    if (report?.timeline) return report.timeline
    if (!report?.results.length) return []
    const turn = currentMessages().filter(message => message.role === 'user').length
    return [{ turn, batches: [report.results] }]
  })
  const visibleNames = createMemo(on([boardReady, currentReport], ([ready]) =>
    ready ? visibleObjectNames() : new Set<string>()))
  const hasGraphics = () => visibleNames().size > 0
  const exportOptions = createMemo(() => workspaceExports(activeMode(), hasGraphics()))
  const requestModel = () => preferredModel(models(), authUser()?.model)
  const canUseModel = () => Boolean(requestModel()) && !savingModel()
  const renderDraft = throttle((text: string) => setDraft(text), 80)
  const renderReasoning = throttle((text: string) => setLiveReasoning(text), 80)
  const resizeThrottled = throttle((width: number, height: number) => resizeBoard(width, height), 120)

  const resultAt = (index: number) => {
    const turn = currentMessages().slice(0, index).filter(m => m.role === 'user').length
    const round = rounds().find(item => !item.archived && item.turn === turn)
    if (!round) return
    const commands = round.batches.flat().filter(item => item.status === 'ok')
    if (!commands.length) return
    const last = round.batches.at(-1)
    const plotted = activeMode() === 'cas' && last ? last.filter(item => item.status === 'ok') : commands
    const targets = plotted.flatMap(item => commandTargets(item.labels ?? [], item.command))
    const labels = [...new Set(targets)].filter(name => visibleNames().has(name))
    let status = labels.length ? '图形已绘制' : '命令已执行'
    if (modeDefinition(activeMode()).submitLabel === '计算') status = '计算已完成'
    if (last?.some(item => item.status !== 'ok')) status = '部分步骤未完成'
    else if (last?.some(item => hasUndefinedValue(item.value))) status = '存在未定义的结果'
    const distribution = activeMode() === 'probability' && boardReady() && round === rounds()[0]
      && status === '计算已完成' && Boolean(probabilitySelection(commands.map(item => item.command))?.interval)
    return { labels, status, distribution }
  }
  const attachmentsAt = (turnIndex: number, target = activeMode()) => {
    const saved = turnAttachments()[target]
    const history = messagesFor(target)
    if (!saved || saved.owner !== ownerId() || turnIndex >= history.length || history[turnIndex]?.role !== 'user') return undefined
    return saved.turns[turnIndex]
  }
  const stopLiveTurn = () => {
    renderDraft.clear()
    renderReasoning.clear()
    setDraft('')
    setLiveReasoning('')
    setLiveActivity(null)
    setElapsedMs(0)
    setRunning(false)
  }
  const persistPending = (target: CalculatorMode, savedUnnamed = false) =>
    persistCloudSlot(ownerId(), target, cloudSlots()[target], Boolean(pendingModes()[target]), props.draftId, savedUnnamed, (text) => setSyncNote({ ok: false, text }))
  const patchSession = (id: CalculatorMode, patch: Partial<ModeSession>) =>
    setSessions((cur) => { const base = normalizeSessions(cur); return { ...base, [id]: { ...base[id], ...patch } } })
  const patchWorkspace = (id: CalculatorMode, patch: Partial<ModeSession>) => {
    if (!loggedIn()) return patchSession(id, patch)
    setCloudSlots((cur) => ({ ...cur, [id]: { ...(cur[id] ?? blankCloud(id)), ...patch } }))
    revisions.set(id, (revisions.get(id) ?? 0) + 1)
    setPendingModes((cur) => ({ ...cur, [id]: true }))
    persistPending(id)
  }
  const reportFor = (target: CalculatorMode) => (loggedIn() ? cloudSlots()[target]?.report ?? null : (sessions()[target] ?? emptySession()).report)

  function captureWorkspace(owner = ownerId()) {
    if (!boardReady() || loadedMode !== activeMode() || loadedOwner !== owner) return
    const xml = captureBoard()
    const previous = owner ? cloudSlots()[activeMode()]?.report : sessions()[activeMode()]?.report
    const before = previous?.boardXml ?? initialXml
    if (!xml || xml === before || (before && boardContent(xml) === boardContent(before))) return
    const next = { results: [], hint: '', ...previous, objects: listObjects(), boardXml: xml }
    if (owner !== ownerId()) {
      if (!owner) return patchSession(activeMode(), { report: next })
      try {
        const slot = { ...cloudSlots()[activeMode()], report: next }
        if (props.draftId && !slot.id) writeDraft(owner, props.draftId, slot)
        else writePendingCloud(owner, activeMode(), slot)
      } catch { /* Retain snapshot until detached. */ }
      return
    }
    patchWorkspace(activeMode(), { report: next })
    return true
  }

  function scheduleSync(target = activeMode()) {
    window.clearTimeout(syncTimer)
    if (!ownerId() || running()) return
    syncTimer = window.setTimeout(() => void syncCloud(target), 800)
  }

  function syncCloud(target = activeMode(), leaving = false) {
    const owner = ownerId()
    if (!owner || !pendingModes()[target] || (running() && !leaving)) return Promise.resolve()
    const slot = cloudSlots()[target]
    return syncCloudSlot({
      target, leaving, owner, slot, revision: revisions.get(target) ?? 0, generation: cloudGeneration,
      draftId: props.draftId, isLoadedBoard: target === loadedMode, isRunning: running(), isActiveMode: target === activeMode(),
      revisions, saving, titledSessions, ownerId, cloudGeneration: () => cloudGeneration,
      onSyncing: setSyncing,
      onSaved: (saved, unchanged) => {
        if (!slot.id && saved.id && !leaving) rememberBoard(owner, saved.id)
        setCloudSlots((slots) => ({ ...slots, [target]: { ...slots[target], ...saved } }))
        setPendingModes((cur) => ({ ...cur, [target]: !unchanged }))
        persistPending(target, !slot.id)
      },
      onSyncNote: setSyncNote,
      onRetryFlag: (value) => setRetryModes((cur) => ({ ...cur, [target]: value })),
      onScheduleAgain: () => scheduleSync(target),
      onSessionSaved: props.onSessionSaved,
      onAutoTitle: (sessionId, name, prompt, reply) => void runAutoTitle(owner, target, sessionId, name, prompt, reply, {
        ownerId, renamedSessions,
        getSlot: () => cloudSlots()[target],
        applyName: (nextName) => setCloudSlots((slots) => slots[target]?.id === sessionId && slots[target].name === name ? { ...slots, [target]: { ...slots[target], name: nextName } } : slots),
        persist: () => persistPending(target),
      }),
    })
  }

  function setCloudSession(slot: CloudSession, pending: boolean) {
    setCloudSlots((cur) => ({ ...cur, [slot.mode]: slot }))
    if (slot.id) rememberBoard(ownerId(), slot.id)
    cloudLoaded.add(slot.mode)
    if (!pending) return
    setRetryModes((cur) => ({ ...cur, [slot.mode]: true }))
    setPendingModes((cur) => ({ ...cur, [slot.mode]: true }))
    if (slot.mode === activeMode()) setSyncNote({ ok: false, text: '已恢复本机待同步副本，请重试同步' })
  }

  async function loadCloudMode(target: CalculatorMode) {
    if (cloudLoaded.has(target)) return
    const generation = cloudGeneration
    const owner = ownerId()
    const legacy = readPendingCloud(owner, target)
    const slot = legacy ?? await latestCloudSession(target)
    if (generation !== cloudGeneration || owner !== ownerId() || cloudLoaded.has(target)) return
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
    setBoardReady(false); setBoardError(''); setBoardNotice(''); setKeyboard(false)
    setFollowUpHint(false); setCopiedReply(null)
    if (!definition.ready || !definition.applet) { unmountBoard(); return }
    if (!host) return
    const slow = target === 'cas' ? window.setTimeout(() => {
      if (generation === loadGeneration) setBoardNotice('符号计算组件加载较慢，可以继续等待或重新加载。')
    }, 30_000) : undefined
    try {
      await mountBoard(host, { ...definition.applet, coordinateSystem: target === 'geometry' ? showAxes() : undefined })
      if (generation !== loadGeneration) return
      const board = frame()
      if (board) resizeBoard(board.clientWidth, board.clientHeight)
      const saved = reportFor(target)
      if (saved) {
        if (saved.boardXml) restoreBoard(saved.boardXml)
        else {
          const restored = restoreCommands(saved.results.filter((i) => i.status === 'ok').map((i) => i.command), target, { angleUnit: unit(), enforceAngle: false })
          if (hasFailure(restored)) throw new Error('旧会话未能完整恢复，请查看步骤记录后重试')
        }
      }
      if (target === 'geometry' && generation === loadGeneration) setCoordinateSystem(showAxes())
      initialXml = captureBoard()
      loadedOwner = owner; loadedMode = target; setBoardReady(true)
      const canvas = host.querySelector('.EuclidianPanel canvas:not([aria-hidden=true])')
      const observer = new ResizeObserver(() => scheduleFit())
      if (canvas) observer.observe(canvas)
      const stop = onBoardChange(() => {
        window.clearTimeout(snapshotTimer)
        snapshotTimer = window.setTimeout(() => {
          if (generation === loadGeneration && owner === ownerId() && captureWorkspace()) scheduleSync()
        }, 250)
      })
      stopBoardChanges = () => { observer.disconnect(); stop() }
    } catch (reason) {
      if (generation === loadGeneration) setBoardError(reason instanceof Error ? reason.message : '画板加载失败')
    } finally {
      window.clearTimeout(slow)
      if (generation === loadGeneration) setBoardNotice('')
    }
  }

  async function switchMode(next: CalculatorMode) {
    if (running() || (next === activeMode() && !props.onModeChange)) return
    if (props.onModeChange) { props.onModeChange(next); return }
    captureWorkspace(); void syncCloud(activeMode())
    const generation = ++loadGeneration
    const owner = ownerId()
    stopBoardChanges?.(); window.clearTimeout(snapshotTimer); window.clearTimeout(syncTimer)
    loadedMode = null; unmountBoard(); setBoardReady(false)
    turnGeneration += 1; controller?.abort(); stopLiveTurn()
    setError(''); setSyncNote({ ok: false, text: '' }); followMessages = true
    setAttachments([]); setDraggingFiles(false); setMode(next); props.onTrialModeChange?.(next); setWorkspaceReady(false)
    if (loggedIn()) {
      try { await loadCloudMode(next) } catch (reason) {
        if (generation === loadGeneration && owner === ownerId() && next === activeMode()) setError(readableError(reason, '云端会话读取失败'))
      }
    }
    if (generation === loadGeneration && owner === ownerId() && next === activeMode()) { setWorkspaceReady(true); await loadBoard(next) }
  }

  createEffect(on(() => props.initialMode, next => {
    if (!props.onTrialModeChange || !next || next === activeMode()) return
    if (running()) props.onTrialModeChange(activeMode())
    else void switchMode(next)
  }, { defer: true }))

  async function loadWorkspace() {
    const generation = ++loadGeneration
    const owner = ownerId()
    setWorkspaceReady(false); setBoardError(''); setBoardNotice('')
    if (owner) {
      try {
        if (props.draftId) {
          const cached = readDraft(owner, props.draftId)
          const pending = cached?.id ? readPendingSession(owner, cached.id) : null
          const slot = cached?.id ? pending ?? await loadCloudSession(cached.id) : cached ?? { ...blankCloud(props.initialMode ?? 'geometry'), name: props.initialName?.trim() || '' }
          if (generation !== loadGeneration || owner !== ownerId()) return
          setMode(slot.mode); setCloudSession(slot, Boolean(pending || (cached && !cached.id && cached.messages.length)))
        } else if (props.sessionId) {
          const pending = readPendingSession(owner, props.sessionId)
          const slot = pending ?? await loadCloudSession(props.sessionId)
          if (generation !== loadGeneration || owner !== ownerId()) return
          setMode(slot.mode); setCloudSession(slot, Boolean(pending))
        } else await loadCloudMode(activeMode())
      } catch (reason) {
        if (generation !== loadGeneration || owner !== ownerId()) return
        if (props.sessionId || props.draftId) { setBoardError('无法打开此会话，请重试或返回工作台选择其他会话'); return }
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
            const pending = activeSession().input
            if (!owner && pending?.trim() && pending !== saved.prompt) {
              confirmation.ask({
                title: '替换未发送的题目？',
                description: '这个画板里还有未发送的内容。取消可保留原稿，替换后将填入刚带来的题目。',
                action: '替换题目',
                onConfirm: () => fillExample(saved.prompt),
              })
            } else fillExample(saved.prompt)
          }
        }
      } catch { /* Storage unavailable. */ }
      await loadBoard(activeMode())
    }
  }

  async function loadModels() {
    const generation = ++modelGeneration
    const owner = ownerId()
    setLoadingModels(true); setSavingModel(false); setModels([])
    const [platform, personal] = await Promise.allSettled([fetchModels(), owner ? fetchProviders() : Promise.resolve([])])
    if (generation !== modelGeneration || owner !== ownerId()) return
    setModels([...(personal.status === 'fulfilled' ? personalModels(personal.value) : []), ...(platform.status === 'fulfilled' ? platform.value : [])])
    setLoadingModels(false)
  }

  async function chooseModel(modelId: string) {
    const user = authUser()
    if (!user || running() || savingModel() || requestModel()?.id === modelId || !models().some((i) => i.id === modelId)) return
    const token = pb.authStore.token; const generation = modelGeneration
    const isCurrent = () => generation === modelGeneration && ownerId() === user.id && pb.authStore.token === token
    setSavingModel(true); setError('')
    try {
      const updated = await pb.collection('users').update(user.id, { model: modelId })
      if (isCurrent()) pb.authStore.save(token, updated)
    } catch (reason) {
      if (isCurrent()) setError(readableError(reason, '模型切换失败'))
    } finally {
      if (generation === modelGeneration) setSavingModel(false)
    }
  }

  function clearConstruction(scope: ClearScope) {
    const id = activeMode()
    turnGeneration += 1; controller?.abort(); stopLiveTurn()
    window.clearTimeout(snapshotTimer); window.clearTimeout(syncTimer)
    setFollowUpHint(false); setCopiedReply(null)
    if (modeDefinition(id).ready) { resetBoard(); if (id === 'geometry') setCoordinateSystem(showAxes()) }
    if (scope === 'board') patchWorkspace(id, { report: { results: [], hint: '', objects: [], timeline: rounds().map((r) => ({ ...r, archived: true })) } })
    else { setAttachments([]); setTurnAttachments((cur) => { const n = { ...cur }; delete n[id]; return n }); patchWorkspace(id, emptySession()); followMessages = true }
    setError(''); if (scope === 'recover') setBoardReady(true)
    captureWorkspace(); void syncCloud(id); if (scope === 'recover') void loadBoard(id)
  }

  function requestClear(scope: ClearScope) {
    confirmation.ask({
      title: scope === 'board' ? '清空画板？' : '重置整个会话？',
      description: (scope === 'board' ? '将移除画板上的所有对象。对话、草稿和命令记录会保留。' : '将清空当前会话的对话、草稿、命令记录和画板。') + (activeSession().id ? '此操作会同步到云端，无法撤销。' : '此操作无法撤销。'),
      action: scope === 'session' ? '确认重置' : '确认清空',
      onConfirm: () => clearConstruction(scope),
    })
  }

  const setInput = (input: string) => { patchWorkspace(activeMode(), { input }); scheduleSync() }
  function toggleUnit() {
    const next = unit() === 'radian' ? 'degree' : 'radian'
    if (!loggedIn()) setAngleUnit(next)
    patchWorkspace('scientific', { angleUnit: next })
    scheduleSync()
  }
  const fillExample = (example: string) => { setInput(example); inputEl?.focus() }
  const attach = (files: File[]) => {
    if (attaching() || running()) return Promise.resolve()
    const gen = loadGeneration
    return attachWorkspaceFiles(files, attachments(), () => gen === loadGeneration, setAttachments, setError, setAttaching)
  }

  async function submit() {
    const model = requestModel(); const id = activeMode()
    if (attaching() || running() || !boardReady() || !model || savingModel()) return
    captureWorkspace(); controller?.abort()
    const req = new AbortController(); controller = req
    const generation = ++turnGeneration; const owner = ownerId()
    const isCurrent = () => generation === turnGeneration && owner === ownerId() && id === activeMode()
    userToggledThinking = false
    const started = await executeWorkspaceTurn({
      id, model, turnUnit: unit(), thinking: thinkingEnabled(), pending: attachments(), input: activeSession().input,
      messages: activeSession().messages, previousResults: activeSession().report, previousRounds: rounds(),
      signal: req.signal, isCurrent, hasUserToggledThinking: () => userToggledThinking,
      onSaveTurnAttachments: (turnIndex, items) => {
        setTurnAttachments((cur) => ({ ...cur, [id]: { owner, turns: { ...(cur[id]?.owner === owner ? cur[id]!.turns : {}), [turnIndex]: items } } }))
        setAttachments([])
      },
      onPatch: (patch) => patchWorkspace(id, patch),
      onResetLive: () => { setDraft(''); setLiveReasoning(''); setElapsedMs(0); setError(''); setSyncNote({ ok: false, text: '' }); setFollowUpHint(false); setRunning(true) },
      onDraft: (t) => renderDraft(t), onReasoning: (r) => renderReasoning(r),
      onActivity: setLiveActivity, onThinkingOpen: setLiveThinkingOpen, onElapsed: setElapsedMs, onError: setError,
      onFinishTurn: () => { stopLiveTurn(); captureWorkspace(); void syncCloud(id) },
    })
    if (!started && controller === req) controller = undefined
  }

  const refreshView = () => requestAnimationFrame(() => { if (host?.isConnected && boardReady()) { resizeBoard(host.clientWidth, host.clientHeight); if (activeMode() === 'geometry') setCoordinateSystem(showAxes()) } })
  function finishGuide() {
    setGuide(-1)
    setMobileView('chat')
    queueMicrotask(() => inputEl?.focus())
  }
  function nextGuideStep() {
    if (guide() === TOUR_STEPS.length - 1) return finishGuide()
    setGuide(guide() + 1)
    setMobileView('board')
    refreshView()
  }
  const toggleFocus = () => { setFocused(!focused()); refreshView() }
  const resizeConversation = (share: number) => setConversationShare(Math.min(MAX_SHARE, Math.max(MIN_SHARE, share)))
  const retryBoard = () => (workspaceReady() ? void loadBoard(activeMode()) : void loadWorkspace())
  const saveFile = (format: string) => void exportWorkspaceFile(format, shownName(), () => {
    if (captureWorkspace()) scheduleSync()
    return activeSession()
  }, messagesEl, exportOptions().some(item => item.format === 'PNG'))

  registerPaletteActions(() => {
    const actions: PaletteAction[] = []
    if (boardReady() && !running()) {
      if (activeMode() === 'geometry') actions.push({ id: 'ws-axes', group: '画板操作', label: showAxes() ? '隐藏坐标系' : '显示坐标系', icon: 'axes', run: () => { const n = !showAxes(); setShowAxes(n); setCoordinateSystem(n) } })
      if (hasGraphics()) actions.push({ id: 'ws-fit', group: '画板操作', label: '图形居中适配', icon: 'fit', run: () => fitBoard() })
      for (const { format, label, icon } of exportOptions()) {
        actions.push({ id: 'ws-export-' + format.toLowerCase(), group: '导出与分享', label, icon, run: () => saveFile(format) })
      }
      actions.push({ id: 'ws-clear', group: '画板操作', label: '清空画板', icon: 'trash', run: () => requestClear('board') })
    }
    actions.push(
      { id: 'ws-focus', group: '视图与演示', label: focused() ? '退出专注画板' : '进入专注画板', icon: focused() ? 'collapse' : 'expand', shortcut: focused() ? 'Esc' : undefined, run: toggleFocus },
      { id: 'ws-present', group: '视图与演示', label: presentation() ? '退出投屏大字号' : '开启投屏大字号', icon: 'sparkles', run: () => setPresentation(!presentation()) },
    )
    if (!running()) actions.push({ id: 'ws-thinking', group: '偏好设置', label: thinkingEnabled() ? '关闭深度思考' : '开启深度思考', icon: 'bolt', run: () => setThinkingEnabled(!thinkingEnabled()) })
    if (activeSession().id) actions.push({ id: 'ws-share', group: '导出与分享', label: '公开只读分享', icon: 'share', run: () => setSharing(true) })
    return actions
  })

  createResizeObserver(frame, (_, b) => resizeThrottled(b.clientWidth, b.clientHeight))
  createResizeObserver(() => [transcript, messagesEl], () => { if (!transcript.clientHeight) return; lastBottom = transcript.scrollHeight - transcript.clientHeight; if (followMessages) transcript.scrollTop = messagesFor(activeMode()).length ? lastBottom : 0 })
  createAutofocus(() => (boardReady() ? inputEl : undefined))
  createShortcut(['Escape'], () => { if (document.querySelector('dialog[open]')) return; if (focused()) { toggleFocus(); focusButton.focus(); return } controller?.abort(); stopLiveTurn() }, { preventDefault: false })
  for (const modifier of ['Control', 'Meta']) {
    createShortcut([modifier, 'Enter'], () => { if (!focused() && !document.querySelector('dialog[open]')) void submit() })
  }

  onMount(() => {
    if (loggedIn()) {
      try {
        if (!localStorage.getItem('aiggb.onboarded')) {
          setGuide(0)
          localStorage.setItem('aiggb.onboarded', '1')
        }
      } catch { /* The workspace stays usable without a persistent tour preference. */ }
    }
    authSeen = pb.authStore.isValid ? pb.authStore.record?.id || '' : ''
    const stop = pb.authStore.onChange(() => {
      const next = pb.authStore.isValid ? pb.authStore.record?.id || '' : ''
      if (next === authSeen) return
      captureWorkspace(authSeen); authSeen = next
      cloudGeneration += 1; loadGeneration += 1; turnGeneration += 1
      controller?.abort(); stopLiveTurn(); setTurnAttachments({}); setAttachments([]); setDraggingFiles(false); setPreview(null)
      window.clearTimeout(snapshotTimer); window.clearTimeout(syncTimer); stopBoardChanges?.(); loadedMode = null; unmountBoard()
      cloudLoaded.clear(); revisions.clear(); saving.clear(); setCloudSlots(emptyCloudMap()); setPendingModes({}); setRetryModes({}); setSyncing(false)
      followMessages = true; setError(''); setBoardReady(false); setSyncNote({ ok: false, text: '' })
      void loadModels(); void loadWorkspace()
    })
    const backup = () => captureWorkspace()
    window.addEventListener('pagehide', backup)
    onCleanup(() => { stop(); window.removeEventListener('pagehide', backup) })
    void loadModels()
    if (!authSeen && props.initialMode) setMode(props.initialMode)
    else if (!isCalculatorMode(mode())) setMode('geometry')
    void loadWorkspace()
  })

  onCleanup(() => {
    window.clearTimeout(replyCopyTimer); captureWorkspace(loadedOwner)
    if (loadedOwner === ownerId() && (activeSession().id || activeSession().messages.length)) void syncCloud(activeMode(), true)
    modelGeneration += 1; turnGeneration += 1; loadGeneration += 1; cloudGeneration += 1
    controller?.abort(); stopLiveTurn(); window.clearTimeout(snapshotTimer); window.clearTimeout(syncTimer); stopBoardChanges?.(); unmountBoard()
  })

  return (
    <div class="shell workbench" data-presentation={presentation()} classList={{ 'board-focused': focused() }} data-mode={activeMode()}>
      <WorkspaceHeader activeMode={activeMode()} sessionId={activeSession().id} shownName={shownName()}
        editingName={editingName()} setEditingName={setEditingName}
        onRename={(v) => void renameWorkspaceSession(v, shownName(), activeSession().id, renamedSessions, (name) => {
          const m = activeMode(); setCloudSlots((s) => ({ ...s, [m]: { ...s[m], name } })); persistPending(m)
        }, () => setEditingName(false))}
        syncNote={syncNote()} showRetrySync={Boolean(loggedIn() && pendingModes()[activeMode()] && retryModes()[activeMode()])}
        syncing={syncing()} running={running()} boardReady={boardReady()} workspaceReady={workspaceReady()}
        hasModeChange={Boolean(props.onModeChange)} onRetrySync={() => { captureWorkspace(); void syncCloud() }}
        exports={exportOptions()} onExport={saveFile} onShare={() => setSharing(true)} onSwitchMode={(m) => void switchMode(m)} />
      <nav class="mobile-work-tabs" aria-label="工作区视图">
        <button type="button" class="btn ghost" classList={{ active: mobileView() === 'chat' }} aria-pressed={mobileView() === 'chat'} onClick={() => setMobileView('chat')}><Icon name="chat-circle-text" />对话</button>
        <button type="button" class="btn ghost" classList={{ active: mobileView() === 'board' }} aria-pressed={mobileView() === 'board'} onClick={() => { setMobileView('board'); refreshView() }}><Icon name="squares-four" />画板</button>
      </nav>
      <main id="main-content" class="workspace" data-mobile={mobileView()} tabIndex={-1} style={{ '--conversation-share': String(conversationShare() / 100) }}>
        <section id="workspace-conversation" class="conversation" aria-labelledby="conversation-title">
          <h2 id="conversation-title" class="conversation-heading"><Icon name="chat-circle-text" />与数学助手对话</h2>
          <div class="conversation-content" classList={{ 'is-empty': workspaceReady() && messagesFor(activeMode()).length === 0 && !running() && !draft() }}>
            <WorkspaceTranscript activeMode={activeMode()} sessionId={activeSession().id} input={activeSession().input}
              messages={messagesFor(activeMode())} emptyConversation={workspaceReady() && messagesFor(activeMode()).length === 0 && !running() && !draft()}
              running={running()} draft={draft()} liveReasoning={liveReasoning()} elapsedMs={elapsedMs()} liveActivity={liveActivity()}
              liveThinkingOpen={liveThinkingOpen()} onToggleThinking={(open) => { if (open !== liveThinkingOpen()) { userToggledThinking = true; setLiveThinkingOpen(open) } }}
              loadingModels={loadingModels()} savingModel={savingModel()} models={models()} requestModel={requestModel()}
              copiedReply={copiedReply()} onCopyReply={(i) => { setCopiedReply(i); window.clearTimeout(replyCopyTimer); replyCopyTimer = window.setTimeout(() => setCopiedReply(null), 1600) }}
              showJumpBottom={showJumpBottom()} onJumpBottom={() => { if (!transcript) return; followMessages = true; setShowJumpBottom(false); transcript.scrollTo({ top: transcript.scrollHeight, behavior: 'smooth' }) }}
              onScroll={() => { if (!transcript.clientHeight) return; const gap = lastBottom - transcript.scrollTop; followMessages = gap <= 64; setShowJumpBottom(gap > 140) }}
              transcriptRef={(el) => { transcript = el }} messagesRef={(el) => { messagesEl = el }}
              attachmentsAt={attachmentsAt} resultAt={resultAt} onPreview={setPreview} onFillExample={fillExample}
              onLocateBoard={(labels) => { setMobileView('board'); refreshView(); highlightObjects(labels) }}
              onFollowUp={() => { setMobileView('chat'); setFollowUpHint(true); queueMicrotask(() => { inputEl?.focus(); inputEl?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }) }} />
            <WorkspaceComposer activeMode={activeMode()} unit={unit()} onToggleUnit={toggleUnit} input={activeSession().input}
              workspaceReady={workspaceReady()} boardReady={boardReady()} boardError={boardError()} boardNotice={boardNotice()} running={running()}
              attaching={attaching()} draggingFiles={draggingFiles()} setDraggingFiles={setDraggingFiles}
              attachments={attachments()} error={error()} setError={setError} followUpHint={followUpHint()} setFollowUpHint={setFollowUpHint}
              loadingModels={loadingModels()} savingModel={savingModel()} models={models()} requestModel={requestModel()} canUseModel={canUseModel()}
              thinkingEnabled={thinkingEnabled()} setThinkingEnabled={setThinkingEnabled} setInput={setInput} fillExample={fillExample}
              attach={attach} removeAttachment={(id) => setAttachments((cur) => cur.filter((item) => item.id !== id))} onPreview={setPreview}
              onRetryBoard={retryBoard} onChooseModel={(id) => void chooseModel(id)} onSubmit={() => void submit()}
              onStop={() => { controller?.abort(); stopLiveTurn() }} inputRef={(el) => { inputEl = el }}
              onKeyDown={(event) => { if (event.key === 'Enter' && !event.isComposing && !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey) { event.preventDefault(); void submit() } }} />
          </div>
        </section>
        <div class="workspace-divider" role="separator" tabIndex={0} aria-orientation="vertical"
          aria-label="调整对话与画板宽度" aria-controls="workspace-conversation"
          aria-valuemin={MIN_SHARE} aria-valuemax={MAX_SHARE} aria-valuenow={Math.round(conversationShare())} aria-valuetext={`对话宽度 ${Math.round(conversationShare())}%`}
          title="拖动或使用左右方向键调整宽度"
          onPointerDown={(e) => { if (!e.isPrimary || e.button !== 0) return; const d = e.currentTarget; e.preventDefault(); dividerGrabOffset = e.clientX - d.getBoundingClientRect().left; d.setPointerCapture(e.pointerId); d.focus({ preventScroll: true }) }}
          onPointerMove={(e) => { const d = e.currentTarget; if (!d.hasPointerCapture(e.pointerId)) return; const b = d.parentElement!.getBoundingClientRect(); const w = b.width - d.offsetWidth; if (w > 0) resizeConversation((e.clientX - b.left - dividerGrabOffset) / w * 100) }}
          onKeyDown={(e) => { const map: Record<string, number> = { ArrowLeft: conversationShare() - 2, ArrowRight: conversationShare() + 2, Home: MIN_SHARE, End: MAX_SHARE }; if (e.key in map) { resizeConversation(map[e.key]); e.preventDefault() } }} />
        <WorkspaceStage activeMode={activeMode()} visibleCount={visibleNames().size} boardReady={boardReady()} boardError={boardError()} boardNotice={boardNotice()}
          workspaceReady={workspaceReady()} running={running()} showAxes={showAxes()} setShowAxes={setShowAxes} unit={unit()}
          onToggleUnit={toggleUnit}
          focused={focused()} onToggleFocus={toggleFocus} focusButtonRef={(el) => { focusButton = el }}
          keyboard={keyboard()} setKeyboard={setKeyboard} presentation={presentation()} setPresentation={setPresentation}
          softCanvas={softCanvas()} setSoftCanvas={setSoftCanvas} invertCanvas={invertCanvas()} setInvertCanvas={setInvertCanvas}
          onRequestClear={requestClear} onRetryBoard={retryBoard} frameRef={setFrame} hostRef={(el) => { host = el }}
          rounds={rounds()} messages={messagesFor(activeMode())} />
      </main>
      <Show when={guide() >= 0}>
        <aside class="tour" data-step={guide()} aria-label="新手引导">
          <div class="tour-head"><span class="tour-dots" aria-hidden="true"><For each={TOUR_STEPS}>{(_, i) => <i classList={{ active: i() === guide() }} />}</For></span><small>{guide() + 1} / {TOUR_STEPS.length}</small></div>
          <p aria-live="polite">{TOUR_STEPS[guide()]}</p>
          <div class="tour-actions"><button class="btn ghost" type="button" onClick={finishGuide}>跳过</button><button class="btn" type="button" onClick={nextGuideStep}>{guide() === TOUR_STEPS.length - 1 ? '完成' : '下一步'}</button></div>
        </aside>
      </Show>
      <Show when={sharing() && activeSession().id}>{(id) => <Share id={id()} close={() => setSharing(false)} />}</Show>
      <AttachmentPreviewModal state={preview()} onClose={() => setPreview(null)} />
      {confirmation.dialog}
      <footer class="workspace-footer"><span>{loggedIn() ? (activeSession().id ? '登录会话 · 自动保存到云端' : '本机草稿 · 发送消息后保存到云端') : '访客模式 · 会话保存在本机'}</span></footer>
    </div>
  )
}
