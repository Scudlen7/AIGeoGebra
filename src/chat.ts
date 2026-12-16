import { createOpenAICompatible } from '@ai-sdk/openai-compatible'
import { stepCountIs, streamText, tool, type ModelMessage } from 'ai'
import { z } from 'zod'
import { executeCommands, listObjects } from './board'
import { authToken } from './pb'
import { objectContext, systemPrompt } from './prompt'
import { assistantText, toolMarkupStart } from './assistant-text'
import type { PersonalConnection } from './providers'
import type { AngleUnit, CalculatorMode, ChatTurn, CommandResult, ConstructionReport, LlmStatus, TurnActivity } from './types'

const MAX_STORED_REASONING = 16_000
const MATH_TEMPERATURE = 0.2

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

  let messages: ModelMessage[] = options.messages.map(message => {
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
  let toolError = ''
  let latestReport: ConstructionReport | undefined
  let reasoning = ''
  const steps: string[] = []
  const emitActivity = (phase: TurnActivity['phase'], label: string) => {
    options.onActivity?.({ phase, label, steps: [...steps] })
  }
  const recent = options.messages.slice(-3).reverse().map(message => message.content)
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
      system: systemPrompt(options.mode, listObjects(), options.angleUnit ?? 'degree', recent),
      messages,
      abortSignal: options.signal,
      headers: token ? { 'X-PB-Token': token } : undefined,
      maxRetries: 1,
      stopWhen: stepCountIs(6),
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
            if (++calls > 5) throw new Error('本轮作图调整次数已达上限，请检查画板后补充要求。')
            const actionLabel = options.mode === 'scientific' || options.mode === 'cas' ? '计算' : '作图'
            emitActivity('tool', `正在执行第 ${calls} 步${actionLabel}（${commands.length} 条命令）…`)
            const report = executeCommands(commands, options.mode, {
              angleUnit: options.angleUnit,
              enforceAngle: true,
            })
            options.onReport(report)
            latestReport = report
            toolError = ''
            recent.unshift(...commands.slice().reverse())
            const failedCount = report.results.filter(item => item.status === 'failed').length
            const warningCount = report.warnings?.length ?? 0
            if (failedCount > 0) {
              steps.push(`第 ${calls} 步：执行 ${commands.length} 条命令，${failedCount} 条失败，准备自动修正`)
              emitActivity('retrying', `第 ${calls} 步有 ${failedCount} 条命令失败，正在自动修正…`)
            } else if (warningCount > 0) {
              steps.push(`第 ${calls} 步：执行 ${commands.length} 条命令，检测到 ${warningCount} 处未定义结果，正在核对`)
              emitActivity('retrying', `检测到 ${warningCount} 处未定义结果，正在核对修正…`)
            } else {
              steps.push(`第 ${calls} 步：执行 ${commands.length} 条命令（全部成功）`)
              emitActivity('thinking', `第 ${calls} 步${actionLabel}完成，正在核对并整理过程…`)
            }
            return { ...report, ...objectContext(report.objects, recent) }
          },
        }),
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
    if (!finalText && calls) {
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
