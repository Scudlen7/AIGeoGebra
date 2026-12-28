import type { ChatTurn } from './types'

export const DEFAULT_HISTORY_CHAR_BUDGET = 24_000
export const RECENT_VERBATIM_TURNS = 4
export const MAX_HISTORICAL_ATTACHMENT_CHARS = 320
export const MAX_HISTORICAL_TURN_CHARS = 800

const ATTACHMENT_BLOCK_RE = /(\[附件文件：[^\n\]]+\]\n)([\s\S]*?)(?=\n\n\[附件文件：|$)/g

export type CompactHistoryResult = {
  turns: ChatTurn[]
  compacted: boolean
  droppedCount: number
  originalChars: number
  finalChars: number
}

function turnPayloadChars(turn: ChatTurn) {
  return JSON.stringify({ role: turn.role, content: turn.content }).length
}

function totalPayloadChars(turns: readonly ChatTurn[]) {
  let total = 0
  for (const turn of turns) total += turnPayloadChars(turn)
  return total
}

function compactAttachmentBlocks(content: string, maxBodyChars: number) {
  let changed = false
  const next = content.replace(ATTACHMENT_BLOCK_RE, (_match, header: string, body: string) => {
    const trimmed = body.trim()
    if (trimmed.length <= maxBodyChars) return `${header}${body}`
    changed = true
    return `${header}${trimmed.slice(0, maxBodyChars).trimEnd()}\n…（历史附件正文已精简，原共 ${trimmed.length} 字）`
  })
  return { content: next, changed }
}

function truncateTurnText(content: string, maxChars: number) {
  if (content.length <= maxChars) return { content, changed: false }
  const head = Math.max(80, maxChars - 180)
  const tail = Math.min(120, Math.max(0, maxChars - head - 40))
  const suffix = tail > 0 ? `\n…（历史消息已截断，原共 ${content.length} 字）…\n${content.slice(-tail)}` : `\n…（历史消息已截断，原共 ${content.length} 字）`
  return { content: `${content.slice(0, head).trimEnd()}${suffix}`, changed: true }
}

export function compactChatHistory(
  turns: readonly ChatTurn[],
  options: {
    budget?: number
    recentVerbatim?: number
    maxAttachmentChars?: number
    maxHistoricalTurnChars?: number
  } = {},
): CompactHistoryResult {
  const budget = options.budget ?? DEFAULT_HISTORY_CHAR_BUDGET
  const recentVerbatim = Math.max(1, options.recentVerbatim ?? RECENT_VERBATIM_TURNS)
  const maxAttachmentChars = options.maxAttachmentChars ?? MAX_HISTORICAL_ATTACHMENT_CHARS
  const maxHistoricalTurnChars = options.maxHistoricalTurnChars ?? MAX_HISTORICAL_TURN_CHARS
  const originalChars = totalPayloadChars(turns)
  if (!turns.length || originalChars <= budget) {
    return { turns: [...turns], compacted: false, droppedCount: 0, originalChars, finalChars: originalChars }
  }

  let lastUserIndex = -1
  for (let i = turns.length - 1; i >= 0; i -= 1) {
    if (turns[i].role === 'user') {
      lastUserIndex = i
      break
    }
  }
  const protectedStart = Math.min(
    lastUserIndex >= 0 ? lastUserIndex : turns.length - 1,
    Math.max(0, turns.length - recentVerbatim),
  )

  const working = turns.map(turn => ({ ...turn }))
  let compacted = false

  // Pass 1: shrink verbose historical attachment bodies before touching conversational prose.
  for (let i = 0; i < protectedStart; i += 1) {
    const result = compactAttachmentBlocks(working[i].content, maxAttachmentChars)
    if (result.changed) {
      working[i].content = result.content
      compacted = true
    }
  }

  // Pass 2: trim oversized older turns while leaving recent turns and the latest user turn untouched.
  if (totalPayloadChars(working) > budget) {
    for (let i = 0; i < protectedStart && totalPayloadChars(working) > budget; i += 1) {
      const result = truncateTurnText(working[i].content, maxHistoricalTurnChars)
      if (result.changed) {
        working[i].content = result.content
        compacted = true
      }
    }
  }

  // Pass 3: drop oldest turns ahead of the protected tail if still above budget.
  let droppedCount = 0
  let dropCursor = 0
  const markerFor = (count: number): ChatTurn => ({
    role: 'user',
    content: `（更早的 ${count} 条历史对话已省略以控制上下文长度，以下保留近期对话。）`,
  })
  while (dropCursor < protectedStart) {
    const current = working.slice(dropCursor)
    const candidateChars = totalPayloadChars(droppedCount > 0 ? [markerFor(droppedCount), ...current] : current)
    if (candidateChars <= budget) break
    dropCursor += 1
    droppedCount += 1
    compacted = true
  }

  let resultTurns = working.slice(dropCursor)
  if (droppedCount > 0 && totalPayloadChars([markerFor(droppedCount), ...resultTurns]) <= budget) {
    resultTurns = [markerFor(droppedCount), ...resultTurns]
  }

  // Pass 4: if non-latest turns inside the protected window still overflow, shrink or drop them while preserving the latest user turn verbatim.
  const tailKeep = lastUserIndex >= 0 ? turns.length - lastUserIndex : 1
  let mutableEnd = resultTurns.length - tailKeep
  if (totalPayloadChars(resultTurns) > budget && mutableEnd > 0) {
    const startIndex = resultTurns[0]?.content.startsWith('（更早的 ') ? 1 : 0
    for (let i = startIndex; i < mutableEnd && totalPayloadChars(resultTurns) > budget; i += 1) {
      const shrunk = compactAttachmentBlocks(resultTurns[i].content, maxAttachmentChars)
      if (shrunk.changed) {
        resultTurns[i].content = shrunk.content
        compacted = true
      }
    }
    while (mutableEnd > startIndex && totalPayloadChars(resultTurns) > budget) {
      resultTurns.splice(startIndex, 1)
      mutableEnd -= 1
      droppedCount += 1
      compacted = true
      if (startIndex === 1) resultTurns[0] = markerFor(droppedCount)
    }
    if (startIndex === 1 && totalPayloadChars(resultTurns) > budget) {
      resultTurns.shift()
    }
  }

  const finalChars = totalPayloadChars(resultTurns)
  return { turns: resultTurns, compacted, droppedCount, originalChars, finalChars }
}
