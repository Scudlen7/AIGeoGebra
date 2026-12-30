import { For, Show, onCleanup } from 'solid-js'
import { AssistantReply } from './AssistantReply'
import { AttachmentList, type AttachmentPreviewState } from './AttachmentStrip'
import type { ComposerAttachment } from './attachments'
import { assistantText } from './assistant-text'
import { highlightObjects } from './board'
import { copyCodeBlock, copyToClipboard } from './clipboard'
import { Icon } from './Icon'
import { modeDefinition } from './modes'
import { loggedIn } from './pb'
import { toast } from './Toast'
import type { PublicModel } from './api'
import type { CalculatorMode, ChatTurn, TurnActivity } from './types'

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
  copiedReply: number | null
  onCopyReply: (index: number) => void
  showJumpBottom: boolean
  onJumpBottom: () => void
  onScroll: () => void
  transcriptRef: (el: HTMLDivElement) => void
  messagesRef: (el: HTMLDivElement) => void
  attachmentsAt: (index: number) => ComposerAttachment[] | undefined
  resultAt: (index: number) => { labels: string[]; status: string; distribution: boolean } | undefined
  onPreview: (state: AttachmentPreviewState) => void
  onFillExample: (example: string) => void
  onLocateBoard: (labels: string[]) => void
  onFollowUp: () => void
}) {
  const current = () => modeDefinition(props.activeMode)
  let highlightTimer: number
  onCleanup(() => window.clearTimeout(highlightTimer))

  const showExamples = () => props.emptyConversation && !props.sessionId && !props.input.trim()
  return (
    <div class="transcript-wrap">
      <div class="transcript" ref={props.transcriptRef} onClick={copyCodeBlock} onScroll={props.onScroll}>
        <Show when={props.emptyConversation}>
          <div class="welcome">
            <h3>今天，想探索什么？</h3>
            <Show when={showExamples()}><p class="lede">{current().empty}</p></Show>
          </div>
        </Show>
        <Show when={showExamples()}>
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
                  <Show when={props.attachmentsAt(index())} fallback={
                    <Show when={message.attachmentCount}><small>本轮有 {message.attachmentCount} 个附件，原件未存入历史</small></Show>
                  }>{(items) => (
                    <AttachmentList items={items()} compact onPreview={(list, itemIndex) => props.onPreview({ items: list, index: itemIndex })} />
                  )}</Show>
                  <p>{message.content}</p>
                </>
              }>
                <Show when={!message.interruption} fallback={
                  <>
                    <p class="meta" role="status">{message.interruption === 'stopped' ? '已停止生成' : '回答中断'}</p>
                    <Show when={message.content}>
                      <details class="thinking-box">
                        <summary>查看未完成的解答</summary>
                        <div class="thinking-body"><AssistantReply text={assistantText(message.content)} durationMs={message.durationMs} /></div>
                      </details>
                    </Show>
                  </>
                }>
                  <AssistantReply text={assistantText(message.content)} reasoning={message.reasoning} steps={message.steps} durationMs={message.durationMs} />
                </Show>
                <div class="result-actions">
                  <Show when={props.resultAt(index())}>{result => <>
                    <small class="result-status">{message.interruption ? '已保留执行记录' : result().status}</small>
                    <Show when={result().distribution}>
                      <span class="small-only"><button type="button" class="btn" onClick={() => props.onLocateBoard([])}>
                        <Icon name="chart-bell" />查看分布图
                      </button></span>
                    </Show>
                    <Show when={result().labels.length}>
                      <button type="button" class="btn" onClick={() => {
                        props.onLocateBoard(result().labels)
                        window.clearTimeout(highlightTimer)
                        highlightTimer = window.setTimeout(() => highlightObjects([]), 1500)
                      }}><Icon name="crosshair" /><span class="wide-only">定位到画板图形</span><span class="small-only">查看画板</span></button>
                    </Show>
                    <Show when={!message.interruption}>
                      <button class="btn ghost" type="button" disabled={props.running} onClick={props.onFollowUp}><Icon name="pencil" />继续修改</button>
                    </Show>
                  </>}</Show>
                  <Show when={message.interruption && props.messages[index() - 1]?.role === 'user'}>
                    <button class="btn ghost" type="button" disabled={props.running || Boolean(props.input.trim())}
                      onClick={() => props.onFillExample(props.messages[index() - 1].content)}><Icon name="pencil" />重新编辑原题</button>
                    <Show when={props.messages[index() - 1].attachmentCount}><small>请重新添加附件</small></Show>
                  </Show>
                  <Show when={message.content}><button type="button" class="btn ghost result-copy" aria-label="复制解答" title="复制 Markdown / LaTeX" onClick={async () => {
                    if (!await copyToClipboard(assistantText(message.content))) return
                    props.onCopyReply(index())
                    toast('已复制解答内容', 'success')
                  }}><Icon name={props.copiedReply === index() ? 'check' : 'copy'} /><span>{props.copiedReply === index() ? '已复制' : '复制解答'}</span></button></Show>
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
