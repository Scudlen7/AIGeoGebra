import { writeClipboard } from '@solid-primitives/clipboard'
import { For, Show, onCleanup } from 'solid-js'
import { AssistantReply } from './AssistantReply'
import { AttachmentList, type AttachmentPreviewState } from './AttachmentStrip'
import type { ComposerAttachment } from './attachments'
import { assistantText } from './assistant-text'
import { highlightObjects } from './board'
import { Icon } from './Icon'
import { modeDefinition } from './modes'
import { loggedIn } from './pb'
import { toast } from './Toast'
import type { PublicModel } from './api'
import type { CalculatorMode, ChatTurn, CommandResult, TurnActivity } from './types'

export function WorkspaceTranscript(props: {
  activeMode: CalculatorMode
  sessionId: string | null | undefined
  input: string
  messages: ChatTurn[]
  emptyConversation: boolean
  running: boolean
  draft: string
  liveReasoning: string
  elapsedMs: number
  liveActivity: TurnActivity | null
  liveThinkingOpen: boolean
  onToggleThinking: (open: boolean) => void
  loadingModels: boolean
  savingModel: boolean
  models: PublicModel[]
  requestModel: PublicModel | undefined
  boardReady: boolean
  copiedReply: number | null
  onCopyReply: (index: number) => void
  showJumpBottom: boolean
  onJumpBottom: () => void
  onScroll: () => void
  transcriptRef: (el: HTMLDivElement) => void
  messagesRef: (el: HTMLDivElement) => void
  attachmentsAt: (index: number) => ComposerAttachment[] | undefined
  drawingAt: (index: number) => CommandResult[] | undefined
  onPreview: (state: AttachmentPreviewState) => void
  onFillExample: (example: string) => void
  onLocateBoard: (labels: string[]) => void
  onFollowUp: () => void
}) {
  const current = () => modeDefinition(props.activeMode)
  let highlightTimer: number
  onCleanup(() => window.clearTimeout(highlightTimer))

  return (
    <div class="transcript-wrap">
      <div class="transcript" ref={props.transcriptRef} onClick={(event) => {
        const target = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-copy-code]') : null
        const code = target?.closest('.code-block')?.querySelector('pre code')?.textContent ?? ''
        if (!target || !code) return
        void writeClipboard(code).then(() => {
          target.textContent = '已复制'
          window.setTimeout(() => { if (target.isConnected) target.textContent = '复制' }, 1400)
        })
      }} onScroll={props.onScroll}>
        <Show when={props.emptyConversation}>
          <div class="welcome">
            <h3>今天，想探索什么？</h3>
            <p class="lede">{props.sessionId ? '在下方输入问题，继续使用当前会话。' : current().empty}</p>
          </div>
        </Show>
        <Show when={props.emptyConversation && !props.sessionId && !props.input.trim()}>
          <div class="example-picker">
            <h3>试试示例问题</h3>
            <div class="examples">
              <For each={current().examples}>
                {(example) => (
                  <button type="button" title={example} onClick={() => props.onFillExample(example)}>
                    <Icon name={current().icon} /><span>{example}</span>
                  </button>
                )}
              </For>
            </div>
          </div>
        </Show>
        <div class="message-list" ref={props.messagesRef}>
          <For each={props.messages}>{(message, index) => (
            <article class={message.role}>
              <Show when={message.role === 'assistant'} fallback={
                <>
                  <Show when={props.attachmentsAt(index())}>{(items) => (
                    <AttachmentList items={items()} compact onPreview={(list, itemIndex) => props.onPreview({ items: list, index: itemIndex })} />
                  )}</Show>
                  <p>{message.content}</p>
                </>
              }>
                <AssistantReply text={assistantText(message.content)} reasoning={message.reasoning} steps={message.steps} durationMs={message.durationMs} />
                <div class="result-actions">
                  <Show when={props.drawingAt(index())}>{(commands) => <>
                    <small class="result-status">{props.activeMode === 'probability' ? '分布与概率已更新' : ['scientific', 'cas'].includes(props.activeMode) ? '计算已完成' : '图形已绘制'}</small>
                    <button type="button" class="btn" disabled={!props.boardReady} onClick={() => {
                      const labels = commands().flatMap((item) => item.labels ?? [])
                      props.onLocateBoard(labels)
                      window.clearTimeout(highlightTimer)
                      highlightTimer = window.setTimeout(() => highlightObjects([]), 1500)
                    }}><Icon name="crosshair" /><span class="wide-only">定位到画板图形</span><span class="small-only">查看画板</span></button>
                    <button class="btn ghost" type="button" onClick={props.onFollowUp}><Icon name="pencil" />继续修改</button>
                  </>}</Show>
                  <button type="button" class="btn ghost result-copy" aria-label="复制解答" title="复制 Markdown / LaTeX" onClick={() => {
                    void writeClipboard(assistantText(message.content))
                    props.onCopyReply(index())
                    toast('已复制解答内容', 'success')
                  }}><Icon name={props.copiedReply === index() ? 'check' : 'copy'} /><span>{props.copiedReply === index() ? '已复制' : '复制解答'}</span></button>
                </div>
              </Show>
            </article>
          )}</For>
          <Show when={props.running || props.draft}>
            <article class="assistant" aria-label="数学助手">
              <AssistantReply text={props.draft} reasoning={props.liveReasoning} durationMs={props.elapsedMs}
                live={props.running} activity={props.liveActivity} open={props.liveThinkingOpen} onToggle={props.onToggleThinking} />
            </article>
          </Show>
          <Show when={!props.loadingModels && !props.savingModel && !props.requestModel}>
            <p class="model-hint">
              {loggedIn()
                ? (props.models.length ? '请先选择一个模型。' : <>请在 <a href="/settings/models">模型偏好</a> 中添加供应商并选择模型。</>)
                : <>你可以直接使用画板，也可以<a href="/login">登录</a>后配置自己的数学助手。</>}
            </p>
          </Show>
        </div>
      </div>
      <Show when={props.showJumpBottom}>
        <button type="button" class="jump-bottom-btn" onClick={props.onJumpBottom}>
          <Icon name="arrow-down" />回到最新消息
        </button>
      </Show>
    </div>
  )
}
