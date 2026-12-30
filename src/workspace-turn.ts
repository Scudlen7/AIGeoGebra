import type { PublicModel } from './api'
import { buildAttachmentPayload, countAttachmentImages, MAX_ATTACHMENTS, MAX_IMAGES, prepareAttachment, type ComposerAttachment } from './attachments'
import { captureBoard, scheduleFit } from './board'
import { modeDefinition } from './modes'
import type { AngleUnit, CalculatorMode, ChatTurn, CommandRound, ModeSession, TurnActivity } from './types'

export async function attachWorkspaceFiles(
  files: File[],
  existing: ComposerAttachment[],
  isSameLoad: () => boolean,
  setAttachments: (items: ComposerAttachment[]) => void,
  setError: (msg: string) => void,
  setAttaching: (value: boolean) => void,
) {
  if (!files.length) return
  setAttaching(true)
  const next = [...existing]
  let firstError = ''
  try {
    for (const file of files) {
      if (next.length >= MAX_ATTACHMENTS) {
        firstError ||= `单轮最多添加 ${MAX_ATTACHMENTS} 个附件，已忽略超出部分。`
        break
      }
      try {
        const item = await prepareAttachment(file, { remainingImageSlots: Math.max(0, MAX_IMAGES - countAttachmentImages(next)) })
        if (!isSameLoad()) return
        next.push(item)
        setAttachments([...next])
      } catch (reason) {
        firstError ||= reason instanceof Error ? reason.message : '无法读取所选文件，请重试。'
      }
    }
    if (isSameLoad()) setError(firstError)
  } finally {
    setAttaching(false)
  }
}

export async function executeWorkspaceTurn(params: {
  id: CalculatorMode
  model: PublicModel
  turnUnit: AngleUnit
  thinking: boolean
  pending: ComposerAttachment[]
  input: string
  messages: ChatTurn[]
  previousResults: ModeSession['report']
  previousRounds: CommandRound[]
  signal: AbortSignal
  isCurrent: () => boolean
  hasUserToggledThinking: () => boolean
  onSaveTurnAttachments: (turnIndex: number, items: ComposerAttachment[]) => void
  onPatch: (patch: Partial<ModeSession>) => void
  onResetLive: () => void
  onDraft: (text: string) => void
  onReasoning: (text: string) => void
  onActivity: (activity: TurnActivity | null) => void
  onThinkingOpen: (open: boolean) => void
  onElapsed: (ms: number) => void
  onError: (msg: string) => void
  onFinishTurn: () => void
}) {
  const { id, model, turnUnit, pending, signal, isCurrent } = params
  const { displayText, promptText, images } = buildAttachmentPayload(pending, params.input)
  if (!displayText || !modeDefinition(id).ready) return false
  const turnIndex = params.messages.length
  const history: ChatTurn[] = [...params.messages, {
    role: 'user', content: displayText, ...(pending.length ? { attachmentCount: pending.length } : {}),
  }]
  const turn = history.filter((message) => message.role === 'user').length
  const batches: CommandRound['batches'] = []
  const startedAt = Date.now()
  const payloadMessages: ChatTurn[] = pending.length
    ? [...history.slice(0, -1), { role: 'user' as const, content: promptText, ...(images.length ? { images } : {}) }]
    : history
  let streamedText = ''
  let streamedReasoning = ''
  let finishedMeta: { reasoning: string; durationMs: number; steps: string[] } | undefined

  if (pending.length) params.onSaveTurnAttachments(turnIndex, pending)
  // Anchor legacy commands before a text-only follow-up changes the last turn.
  const report = params.previousResults
  params.onPatch({
    messages: history, input: '',
    ...(id === 'scientific' ? { angleUnit: turnUnit } : {}),
    ...(report?.results.length && !report.timeline ? { report: { ...report, timeline: params.previousRounds } } : {}),
  })
  params.onResetLive()
  params.onActivity({ phase: 'thinking', label: params.thinking ? '正在深度思考…' : '正在分析题目…', steps: [] })
  params.onThinkingOpen(true)
  const timer = window.setInterval(() => { if (isCurrent()) params.onElapsed(Date.now() - startedAt) }, 200)
  const saveInterruption = () => {
    if (!isCurrent()) return
    params.onPatch({
      messages: [...history, {
        role: 'assistant', content: streamedText, interruption: signal.aborted ? 'stopped' : 'failed',
        ...(streamedReasoning.trim() ? { reasoning: streamedReasoning.trim() } : {}),
        durationMs: Math.max(100, Date.now() - startedAt),
      }],
    })
  }
  signal.addEventListener('abort', saveInterruption, { once: true })

  try {
    const { runTurn } = await import('./chat')
    if (!isCurrent()) return true
    signal.throwIfAborted()
    const answer = await runTurn({
      mode: id,
      angleUnit: turnUnit,
      model: model.id,
      thinking: params.thinking,
      connection: model.connection,
      messages: payloadMessages,
      previousResults: params.previousResults?.results,
      signal,
      onText: (text) => {
        if (!isCurrent() || signal.aborted) return
        streamedText = text
        if (text.trim() && !params.hasUserToggledThinking()) params.onThinkingOpen(false)
        params.onDraft(text)
      },
      onReasoning: (reasoningText) => {
        if (!isCurrent() || signal.aborted) return
        streamedReasoning = reasoningText
        params.onReasoning(reasoningText)
      },
      onActivity: (activity) => {
        if (!isCurrent() || signal.aborted) return
        params.onActivity(activity)
        if (activity.phase === 'answering' && !params.hasUserToggledThinking()) params.onThinkingOpen(false)
      },
      onFinish: (meta) => { finishedMeta = meta },
      onReport: (next, batchIndex = batches.length) => {
        if (!isCurrent() || signal.aborted) return
        const boardXml = captureBoard()
        batches[batchIndex] = next.results
        params.onPatch({ report: { ...next, timeline: [{ turn, batches: [...batches] }, ...params.previousRounds], ...(boardXml ? { boardXml } : {}) } })
        if (next.results.some(result => result.status === 'ok')) scheduleFit()
      },
    })
    if (!isCurrent()) return true
    signal.throwIfAborted()
    const durationMs = finishedMeta?.durationMs ?? Math.max(100, Date.now() - startedAt)
    const reasoning = finishedMeta?.reasoning || streamedReasoning.trim()
    const steps = finishedMeta?.steps?.length ? finishedMeta.steps : undefined
    params.onPatch({
      messages: [...history, {
        role: 'assistant',
        content: answer || '本轮未收到解答，请查看步骤记录或重试。',
        ...(reasoning ? { reasoning } : {}),
        ...(steps ? { steps } : {}),
        durationMs,
      }],
      input: '',
    })
  } catch (reason) {
    if (!isCurrent()) return true
    if (!signal.aborted) {
      saveInterruption()
      const message = reason instanceof Error ? reason.message : '模型请求失败'
      if (/failed to fetch|networkerror|load failed|network connection.*lost/i.test(message)) {
        params.onError(batches.length
          ? '网络连接中断，已保留本轮执行记录。连接恢复后可以继续提问。'
          : '网络请求未完成。请检查连接，恢复后可重新编辑原题。')
      } else {
        params.onError(images.length && !batches.length ? '识图失败，请切换到支持图片和工具调用的模型。' + message : message)
      }
    }
  } finally {
    window.clearInterval(timer)
    signal.removeEventListener('abort', saveInterruption)
    if (isCurrent()) params.onFinishTurn()
  }
  return true
}
