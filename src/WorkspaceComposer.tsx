import { Show } from 'solid-js'
import { AttachmentList, type AttachmentPreviewState } from './AttachmentStrip'
import type { ComposerAttachment } from './attachments'
import { Icon } from './Icon'
import { ModelPicker } from './ModelPicker'
import { modeDefinition } from './modes'
import { loggedIn } from './pb'
import { QuestionTools } from './QuestionTools'
import type { PublicModel } from './api'
import type { AngleUnit, CalculatorMode } from './types'

export function WorkspaceComposer(props: {
  activeMode: CalculatorMode
  unit: AngleUnit
  onToggleUnit: () => void
  input: string
  workspaceReady: boolean
  boardReady: boolean
  boardError: string
  boardNotice: string
  running: boolean
  attaching: boolean
  draggingFiles: boolean
  setDraggingFiles: (value: boolean) => void
  attachments: ComposerAttachment[]
  error: string
  setError: (value: string) => void
  followUpHint: boolean
  setFollowUpHint: (value: boolean) => void
  loadingModels: boolean
  savingModel: boolean
  models: PublicModel[]
  requestModel: PublicModel | undefined
  canUseModel: boolean
  thinkingEnabled: boolean
  setThinkingEnabled: (value: boolean) => void
  setInput: (value: string) => void
  fillExample: (value: string) => void
  attach: (files: File[]) => Promise<void>
  removeAttachment: (id: string) => void
  onPreview: (state: AttachmentPreviewState) => void
  onRetryBoard: () => void
  onChooseModel: (modelId: string) => void
  onSubmit: () => void
  onStop: () => void
  inputRef: (el: HTMLTextAreaElement) => void
  onKeyDown: (event: KeyboardEvent) => void
}) {
  const current = () => modeDefinition(props.activeMode)
  let dragDepth = 0

  return (
    <form
      class="composer"
      classList={{ 'is-dragging': props.draggingFiles }}
      onDragEnter={(event) => {
        if (props.running || !props.workspaceReady) return
        if (!event.dataTransfer?.types?.includes('Files')) return
        event.preventDefault()
        dragDepth += 1
        props.setDraggingFiles(true)
      }}
      onDragOver={(event) => {
        if (props.running || !props.workspaceReady) return
        if (!event.dataTransfer?.types?.includes('Files')) return
        event.preventDefault()
        event.dataTransfer.dropEffect = 'copy'
      }}
      onDragLeave={() => {
        if (dragDepth > 0 && --dragDepth === 0) props.setDraggingFiles(false)
      }}
      onDrop={(event) => {
        event.preventDefault()
        dragDepth = 0
        props.setDraggingFiles(false)
        if (props.running || !props.workspaceReady) return
        const files = event.dataTransfer?.files ? Array.from(event.dataTransfer.files) : []
        if (files.length) void props.attach(files)
      }}
      onSubmit={(event) => {
        event.preventDefault()
        props.onSubmit()
      }}
    >
      <label class="visually-hidden" for="math-prompt">描述你的问题</label>
      <Show when={props.workspaceReady && props.activeMode === 'scientific'}>
        <p class="meta">当前单位为{props.unit === 'radian' ? '弧度' : '角度'}
          <button type="button" class="unit-toggle small-only" disabled={props.running} onClick={props.onToggleUnit}>
            切换为{props.unit === 'radian' ? '角度' : '弧度'}
          </button>
        </p>
      </Show>
      <Show when={props.error}>
        <div class="composer-error" role="alert">
          <Icon name="alert" />
          <span>{props.error}</span>
          <button type="button" aria-label="关闭提示" onClick={() => props.setError('')}><Icon name="x" /></button>
        </div>
      </Show>
      <Show when={props.followUpHint}>
        <div class="followup-chip">
          <Icon name="sparkles" />
          <span>可以继续提问，或补充条件修改解答</span>
          <button type="button" aria-label="收起提示" onClick={() => props.setFollowUpHint(false)}><Icon name="x" /></button>
        </div>
      </Show>
      <Show when={current().ready && !props.boardReady}>
        <div class="composer-board-status">
          <p id="composer-board-status" class="meta" role={props.boardError ? 'alert' : 'status'}>
            {props.boardError ? '画板加载失败，请重试加载。' : props.boardNotice || '可以先输入题目，画板就绪后即可发送。'}
          </p>
          <Show when={props.boardError || props.boardNotice}>
            <button class="btn ghost small-only" type="button" onClick={props.onRetryBoard}>重新加载画板</button>
          </Show>
        </div>
      </Show>
      <fieldset disabled={props.running || !props.workspaceReady} class="question-input">
        <QuestionTools mode={props.activeMode} prompt={props.input} fill={props.fillExample} attach={props.attach} error={props.setError} />
      </fieldset>
      <Show when={props.draggingFiles}>
        <p class="composer-drop-hint" role="status">松开即可添加到本轮附件（支持图片、PDF 及文本文件）</p>
      </Show>
      <Show when={props.attaching}>
        <p class="attachment-status" role="status">正在处理附件…</p>
      </Show>
      <Show when={props.attachments.length > 0}>
        <AttachmentList
          items={props.attachments}
          removable
          disabled={props.running}
          onRemove={props.removeAttachment}
          onPreview={(list, itemIndex) => props.onPreview({ items: list, index: itemIndex })}
        />
      </Show>
      <textarea
        onPaste={(event) => {
          const files = event.clipboardData?.files?.length
            ? Array.from(event.clipboardData.files)
            : Array.from(event.clipboardData?.items ?? [])
                .filter((item) => item.kind === 'file')
                .map((item) => item.getAsFile())
                .filter((file): file is File => Boolean(file))
          if (files.length) {
            event.preventDefault()
            void props.attach(files)
          }
        }}
        id="math-prompt"
        ref={props.inputRef}
        rows={2}
        value={props.input}
        placeholder={current().placeholder}
        aria-describedby={current().ready && !props.boardReady ? 'composer-board-status' : undefined}
        disabled={props.running || !props.workspaceReady}
        onInput={(event) => props.setInput(event.currentTarget.value)}
        onKeyDown={props.onKeyDown}
      />
      <div class="composer-actions">
        <div class="composer-controls">
          <div class="model-slot">
            <Show when={loggedIn() && props.models.length > 0} fallback={
              <p class="meta" title={props.requestModel?.label}>{props.loadingModels ? '正在读取模型…' : props.requestModel?.label ?? '模型未配置'}</p>
            }>
              <ModelPicker models={props.models} selected={props.requestModel} disabled={props.running || props.savingModel}
                saving={props.savingModel} onSelect={props.onChooseModel} />
            </Show>
          </div>
          <button type="button" class="btn ghost thinking-toggle" aria-pressed={props.thinkingEnabled}
            disabled={props.running} title="开启后让支持的模型深入推理，关闭可加快简单问题的回答"
            onClick={() => props.setThinkingEnabled(!props.thinkingEnabled)}>
            深度思考
          </button>
        </div>
        <Show when={props.running} fallback={
          <button
            type="submit" class="btn composer-send" aria-label={current().submitLabel} title="Enter 发送，Shift + Enter 换行"
            disabled={props.running || !props.boardReady || !props.canUseModel || !current().ready || props.attaching || (!props.attachments.length && !props.input.trim())}
          >
            <Icon name="arrow-right" />
          </button>
        }>
          <button type="button" class="btn composer-stop" onClick={props.onStop}>停止</button>
        </Show>
      </div>
      <p class="key-hint">
        <span class="wide-only">{props.running ? '按 Esc 停止生成' : 'Enter 发送 · Shift+Enter 换行'}</span>
        <span class="small-only">{props.running ? '点击停止可中断回答' : '点击右侧按钮发送'}</span>
      </p>
    </form>
  )
}
