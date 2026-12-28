import { createOpenAICompatible } from '@ai-sdk/openai-compatible'
import { stepCountIs, streamText, tool, type ModelMessage } from 'ai'
import { z } from 'zod'
import * as board from './board'
import { compactChatHistory } from './agent-context'
import { authToken } from './pb'
import { objectContext, systemPrompt } from './prompt'
import { assistantText, toolMarkupStart } from './assistant-text'
import type { PersonalConnection } from './providers'
import type { AngleUnit, CalculatorMode, ChatTurn, CommandResult, ConstructionReport, LlmStatus, TurnActivity } from './types'

const MAX_STORED_REASONING = 16_000
const MATH_TEMPERATURE = 0.2
const MAX_APPLY_CALLS = 5
const MAX_INSPECT_CALLS = 8
const MAX_DELETE_CALLS = 5
const MAX_VIEW_CALLS = 6
const MAX_AGENT_STEPS = 8

function normalizeBatchFingerprint(commands: string[]) {
  return commands
    .map(command =>
      command
        .replace(/（/g, '(')
        .replace(/）/g, ')')
        .replace(/，/g, ',')
        .replace(/：/g, ':')
        .replace(/\s+/g, '')
        .toLowerCase(),
    )
    .join('\n')
}

function isThinkingToggleModel(modelId: string) {
  return /(?:deepseek-(?:flash|reasoner|v\d)|ecnu-(?:max|plus))/i.test(modelId)
}

function isClaudeThinkingModel(modelId: string) {
  return /claude-(?:3-7|sonnet-4|opus-4|haiku-4|4)/i.test(modelId)
}

function supportsLowTemperature(modelId: string, isClaude: boolean, thinking: boolean) {
  if (isClaude && thinking && isClaudeThinkingModel(modelId)) return false
  if (/^(?:o[134](?:$|-)|gpt-5)/i.test(modelId)) return false
  if (thinking && /deepseek-reasoner/i.test(modelId)) return false
  return true
}

function trimReasoning(text: string) {
  const clean = text.trim()
  if (clean.length <= MAX_STORED_REASONING) return clean
  return clean.slice(0, MAX_STORED_REASONING) + '\n\n…（思考过程较长，已截断保存）'
}

export async function fetchLlmStatus(): Promise<LlmStatus> {
  const response = await fetch('/api/status')
  if (!response.ok) return { configured: false, model: '' }
  return response.json() as Promise<LlmStatus>
}

export async function runTurn(options: {
  mode: CalculatorMode
  angleUnit?: AngleUnit
  model: string
  thinking?: boolean
  connection?: PersonalConnection
  messages: ChatTurn[]
  previousResults?: CommandResult[]
  onText: (text: string) => void
  onReasoning?: (reasoning: string) => void
  onActivity?: (activity: TurnActivity) => void
  onFinish?: (meta: { reasoning: string; durationMs: number; steps: string[] }) => void
  onReport: (report: ConstructionReport) => void
  signal: AbortSignal
}) {
  const token = authToken()
  const modelId = options.connection?.modelId || options.model
  const thinking = options.thinking !== false
  const path = options.connection ? '/api/providers/' + encodeURIComponent(options.connection.providerId) : '/llm'
  const baseURL = window.location.origin + path
  const isClaude = options.connection?.protocol === 'anthropic'
  const claudeThinking = isClaude && thinking && isClaudeThinkingModel(modelId)
  const temperature = supportsLowTemperature(modelId, isClaude, thinking) ? MATH_TEMPERATURE : undefined
  const model = isClaude
    ? (await import('@ai-sdk/anthropic')).createAnthropic({ apiKey: 'proxy', baseURL }).chat(modelId)
    : createOpenAICompatible({
        name: 'llm',
        baseURL,
        apiKey: 'proxy',
        includeUsage: false,
        transformRequestBody: (body) => {
          return !thinking && isThinkingToggleModel(modelId) ? { ...body, thinking: { type: 'disabled' } } : body
        },
      }).chatModel(modelId)
  options.signal.throwIfAborted()

  const compacted = compactChatHistory(options.messages)
  let messages: ModelMessage[] = compacted.turns.map(message => {
    if (message.role === 'assistant') return { role: 'assistant', content: assistantText(message.content) }
    const images = message.images?.length ? message.images : message.image ? [message.image] : []
    return {
      role: 'user',
      content: images.length
        ? [{ type: 'text', text: message.content }, ...images.map(image => ({ type: 'image' as const, image }))]
        : message.content,
    }
  })
  const startedAt = Date.now()
  let calls = 0
  let inspectCalls = 0
  let deleteCalls = 0
  let viewCalls = 0
  let boardRevision = 0
  const failedBatches = new Map<string, string>()
  const isGraphicsMode = options.mode === 'geometry' || options.mode === '3d' || options.mode === 'graphing'
  let toolError = ''
  let latestReport: ConstructionReport | undefined
  let reasoning = ''
  const steps: string[] = []
  if (compacted.compacted) {
    steps.push(
      compacted.droppedCount > 0
        ? `上下文压缩：已精简历史附件并省略 ${compacted.droppedCount} 条较早对话`
        : '上下文压缩：已精简较早历史附件正文',
    )
  }
  const emitActivity = (phase: TurnActivity['phase'], label: string) => {
    options.onActivity?.({ phase, label, steps: [...steps] })
  }
  const recent = compacted.turns.slice(-3).reverse().map(message => message.content)
  if (options.previousResults) recent.push(...options.previousResults.map(item => item.command).reverse())
  emitActivity('thinking', thinking ? '正在深度思考…' : '正在分析题目…')
  for (let attempt = 0; attempt < 2; attempt += 1) {
    let text = ''
    let stepHasReasoning = false
    let answered = false
    let invalidText = false
    const result = streamText({
      model,
      ...(temperature !== undefined ? { temperature } : {}),
      providerOptions: isClaude
        ? claudeThinking
          ? { anthropic: { thinking: { type: 'enabled', budgetTokens: 4096 } } }
          : !thinking
            ? { anthropic: { thinking: { type: 'disabled' } } }
            : undefined
        : undefined,
      system: systemPrompt(options.mode, board.listObjects(), options.angleUnit ?? 'degree', recent),
      messages,
      abortSignal: options.signal,
      headers: token ? { 'X-PB-Token': token } : undefined,
      maxRetries: 1,
      stopWhen: stepCountIs(MAX_AGENT_STEPS),
      // Let the model clarify contradictory requirements, or correct a valid but wrong drawing.
      toolChoice: 'auto',
      tools: {
        applyCommands: tool({
          description:
            options.mode === '3d'
              ? '在当前 3D 计算器上按顺序执行英文命令。点使用三个坐标。遇到第一条失败会停止。修复时不要重复已成功的命令。'
              : options.mode === 'scientific'
                ? '在科学计算器中按顺序执行赋值算式，例如 a = sin(30°)。遇到第一条失败会停止。修复时不要重复已成功的算式。'
                : options.mode === 'probability'
                  ? '在概率计算器中按顺序执行分布命令，例如 p = Normal(0, 1, 1.96, true)。成功后分布菜单和曲线会一起更新。遇到第一条失败会停止。修复时不要重复已成功的命令。'
                  : '在当前 GeoGebra 计算器中按顺序执行英文命令并返回结果。遇到第一条失败会停止。修复时不要重复已成功的命令。',
          inputSchema: z.object({
            commands: z
              .array(z.string().min(1))
              .min(1)
              .max(24)
              .describe('有序的 GeoGebra 输入栏命令，英文命令名，一条命令一个字符串'),
          }),
          execute: async ({ commands }) => {
            options.signal.throwIfAborted()
            if (++calls > MAX_APPLY_CALLS) throw new Error('本轮作图调整次数已达上限，请检查画板后补充要求。')
            const fingerprint = `${boardRevision}::${normalizeBatchFingerprint(commands)}`
            const previousError = failedBatches.get(fingerprint)
            if (previousError !== undefined) {
              steps.push(`第 ${calls} 步：拦截重复失败批次（${commands.length} 条命令），改为修正方案`)
              emitActivity('retrying', '已拦截重复失败命令，正在调整修正方案…')
              return {
                intercepted: true,
                status: 'intercepted',
                error: '检测到重复提交与上次失败相同的命令批次（画板状态未变化），已拦截本次执行。请先修正出错命令，或调用 inspectBoard 查看画板当前对象。',
                previousError,
                hint: '请勿重复执行刚才失败的相同命令；修正语法或标签冲突后再试，或先 inspectBoard 核对已有对象。',
                ...objectContext(board.listObjects(), recent),
              }
            }
            const actionLabel = options.mode === 'scientific' || options.mode === 'cas' ? '计算' : '作图'
            emitActivity('tool', `正在执行第 ${calls} 步${actionLabel}（${commands.length} 条命令）…`)
            const report = board.executeCommands(commands, options.mode, {
              angleUnit: options.angleUnit,
              enforceAngle: true,
            })
            options.onReport(report)
            latestReport = report
            toolError = ''
            recent.unshift(...commands.slice().reverse())
            const okCount = report.results.filter(item => item.status === 'ok').length
            const failedIndex = report.results.findIndex(item => item.status === 'failed')
            const failedCount = report.results.filter(item => item.status === 'failed').length
            const warningCount = report.warnings?.length ?? 0
            if (okCount > 0) boardRevision += 1
            const recovery = failedIndex >= 0
              ? {
                  failedIndex,
                  failedCommand: report.results[failedIndex].command,
                  error: report.results[failedIndex].error,
                  remainingCommands: report.results
                    .slice(failedIndex)
                    .map(item => item.command),
                }
              : undefined
            if (recovery) {
              failedBatches.set(`${boardRevision}::${normalizeBatchFingerprint(commands)}`, recovery.error || '命令执行失败')
              steps.push(`第 ${calls} 步：执行 ${commands.length} 条命令，${failedCount} 条失败，准备自动修正`)
              emitActivity('retrying', `第 ${calls} 步有 ${failedCount} 条命令失败，正在自动修正…`)
            } else if (warningCount > 0) {
              steps.push(`第 ${calls} 步：执行 ${commands.length} 条命令，检测到 ${warningCount} 处异常（未定义或覆盖/消失），正在核对`)
              emitActivity('retrying', `检测到 ${warningCount} 处异常结果，正在核对修正…`)
            } else {
              steps.push(`第 ${calls} 步：执行 ${commands.length} 条命令（全部成功）`)
              emitActivity('thinking', `第 ${calls} 步${actionLabel}完成，正在核对并整理过程…`)
            }
            return { ...report, ...(recovery ? { recovery } : {}), ...objectContext(report.objects, recent) }
          },
        }),
        inspectBoard: tool({
          description: '只读查看当前画板/计算器的对象列表、定义、当前值及可选二维视图范围。不会修改画板。用于核对几何条件或排查标签冲突。',
          inputSchema: z.object({
            names: z.array(z.string().min(1)).max(40).optional().describe('可选：只查看指定名称的对象'),
            type: z.string().min(1).optional().describe('可选：按对象类型筛选，如 point、segment、circle、polygon、function'),
            includeView: z.boolean().optional().describe('可选：是否同时读取当前二维视图范围'),
          }),
          execute: async ({ names, type, includeView }) => {
            options.signal.throwIfAborted()
            if (++inspectCalls > MAX_INSPECT_CALLS) {
              return { error: '本轮查看画板次数已达上限，请直接基于已有信息完成核对与作答。' }
            }
            emitActivity('tool', '正在只读查看画板对象与视图…')
            const all = board.listObjects()
            const nameFilter = names?.length ? new Set(names) : null
            const typeFilter = type?.trim().toLowerCase() || ''
            const filtered = all.filter(item => {
              if (nameFilter && !nameFilter.has(item.name)) return false
              if (typeFilter && item.type.toLowerCase() !== typeFilter) return false
              return true
            })
            steps.push(`查看画板：共 ${all.length} 个对象，匹配 ${filtered.length} 个`)
            const view = includeView && isGraphicsMode ? board.getBoardView?.() ?? null : undefined
            return {
              total: all.length,
              matched: filtered.length,
              ...objectContext(filtered, recent),
              ...(includeView ? { view } : {}),
            }
          },
        }),
        deleteObjects: tool({
          description: '按名称删除画板中的指定对象。仅用于清理本轮误建或用户明确要求删除的对象，勿擅自删除原有图形。',
          inputSchema: z.object({
            names: z.array(z.string().min(1)).min(1).max(20).describe('要删除的对象名称列表'),
          }),
          execute: async ({ names }) => {
            options.signal.throwIfAborted()
            if (++deleteCalls > MAX_DELETE_CALLS) {
              return { deleted: [], missing: names, error: '本轮删除操作次数已达上限，请检查画板后补充要求。' }
            }
            emitActivity('tool', `正在清理指定对象（${names.length} 个）…`)
            if (!board.deleteObjects) {
              steps.push(`清理对象：当前环境不支持删除（${names.join('、')}）`)
              return { deleted: [], missing: names, warning: '当前画板环境不支持删除对象操作。', ...objectContext(board.listObjects(), recent) }
            }
            const { deleted, missing } = board.deleteObjects(names)
            if (deleted.length > 0) boardRevision += 1
            steps.push(deleted.length ? `清理对象：已删除 ${deleted.join('、')}` : `清理对象：未找到 ${missing.join('、')}`)
            return { deleted, missing, ...objectContext(board.listObjects(), recent) }
          },
        }),
        ...(isGraphicsMode
          ? {
              setBoardView: tool({
                description: '调整图形计算器视图：action="fit" 自动缩放居中显示全部对象；action="bounds" 设置二维坐标范围（平面几何与函数绘图支持）。',
                inputSchema: z.object({
                  action: z.enum(['fit', 'bounds']).describe('视图动作：fit 自动居中全部对象，bounds 设置二维坐标范围'),
                  xMin: z.number().finite().optional().describe('bounds 模式下的横轴最小值'),
                  xMax: z.number().finite().optional().describe('bounds 模式下的横轴最大值'),
                  yMin: z.number().finite().optional().describe('bounds 模式下的纵轴最小值'),
                  yMax: z.number().finite().optional().describe('bounds 模式下的纵轴最大值'),
                }),
                execute: async ({ action, xMin, xMax, yMin, yMax }) => {
                  options.signal.throwIfAborted()
                  if (++viewCalls > MAX_VIEW_CALLS) {
                    return { status: 'limited', error: '本轮调整视图次数已达上限。' }
                  }
                  if (action === 'fit') {
                    emitActivity('tool', '正在自动居中画板视图…')
                    board.fitBoard?.()
                    steps.push('调整视图：自动居中显示全部对象')
                    return { status: 'ok', action: 'fit', view: board.getBoardView?.() ?? null }
                  }
                  if (
                    xMin === undefined || xMax === undefined || yMin === undefined || yMax === undefined ||
                    !Number.isFinite(xMin) || !Number.isFinite(xMax) || !Number.isFinite(yMin) || !Number.isFinite(yMax) ||
                    xMin >= xMax || yMin >= yMax
                  ) {
                    return { status: 'failed', error: 'bounds 模式需要提供满足 xMin < xMax 且 yMin < yMax 的有限数值。' }
                  }
                  emitActivity('tool', '正在设置画板坐标范围…')
                  const applied = board.setBoardView?.({ xMin, xMax, yMin, yMax }) ?? false
                  steps.push(applied ? `调整视图：x∈[${xMin},${xMax}], y∈[${yMin},${yMax}]` : '调整视图：当前模式不支持二维 bounds，请改用 fit')
                  return { status: applied ? 'ok' : 'unsupported', action: 'bounds', view: board.getBoardView?.() ?? null }
                },
              }),
            }
          : {}),
      },
    })

    for await (const part of result.fullStream) {
      options.signal.throwIfAborted()
      if (part.type === 'start-step') {
        if (text) options.onText('')
        text = ''
        stepHasReasoning = false
        answered = false
        if (calls > 0) emitActivity('thinking', '正在核对结果并思考下一步…')
      } else if (part.type === 'reasoning-delta') {
        if (!stepHasReasoning && reasoning) reasoning += '\n\n'
        stepHasReasoning = true
        reasoning += part.text
        options.onReasoning?.(reasoning)
        emitActivity('thinking', calls > 0 ? '正在深度核对结果…' : '正在深度思考…')
      } else if (part.type === 'tool-input-start') {
        const actionLabel = options.mode === 'scientific' || options.mode === 'cas' ? '计算命令' : '作图命令'
        emitActivity('tool', `正在生成第 ${calls + 1} 步${actionLabel}…`)
      } else if (part.type === 'text-delta') {
        text += part.text
        invalidText ||= toolMarkupStart(text) >= 0
        const visible = assistantText(text, true)
        if (!answered && visible.trim()) {
          answered = true
          emitActivity('answering', '正在输出解答过程…')
        }
        options.onText(visible)
      } else if (part.type === 'error') {
        throw part.error instanceof Error ? part.error : new Error('模型请求失败')
      } else if (part.type === 'tool-error') {
        toolError = '工具调用未能完成，请检查命令记录或重试。'
      }
    }

    const finalText = (await result.text).trim() || text.trim()
    if (invalidText || toolMarkupStart(finalText) >= 0) {
      options.onText('')
      if (attempt === 1) throw new Error('模型未能返回有效的工具调用，请重试或切换模型。已执行的步骤保留在画板和命令记录中。')
      steps.push('检测到无效工具格式，正在自动重试')
      emitActivity('retrying', '检测到无效工具格式，正在自动重试…')
      // Preserve actual tool results so a retry does not repeat successful mutations.
      const response = await result.response
      messages = [...messages, ...response.messages.map((message) => message.role === 'assistant' && Array.isArray(message.content)
        ? { ...message, content: message.content.filter((part) => part.type !== 'text') } : message),
        { role: 'user', content: '上一条回复包含无效的工具标记。不要输出 DSML/XML 或模拟工具调用。需要调整图形时请使用真正的 applyCommands 工具；已有成功操作不要重复。条件矛盾时先解释并提问。' }]
      continue
    }
    if (toolError) throw new Error(toolError)
    const finish = () => options.onFinish?.({
      reasoning: trimReasoning(reasoning),
      durationMs: Math.max(100, Date.now() - startedAt),
      steps: [...steps],
    })
    if (hasFailure(latestReport ?? null)) {
      finish()
      return `${finalText}\n\n部分命令未成功，作图尚未完成，请查看命令记录。`.trim()
    }
    if (!finalText && (calls || deleteCalls || viewCalls)) {
      finish()
      return '已执行部分作图步骤，请检查画板和命令记录；本轮未收到最终说明。'
    }
    if (!finalText) throw new Error('模型未返回有效回复，本轮未执行作图，请重试。')
    finish()
    return finalText
  }
  return ''
}

export function hasFailure(report: ConstructionReport | null) {
  return report?.results.some((item: CommandResult) => item.status === 'failed') ?? false
}
