import { createResizeObserver } from '@solid-primitives/resize-observer'
import { For, Show, onCleanup } from 'solid-js'
import { renderMarkdown } from './markdown'
import type { TurnActivity } from './types'

function formatDuration(ms: number) {
  const seconds = Math.max(0.1, ms / 1000)
  if (seconds < 60) return `${seconds.toFixed(1)} 秒`
  const minutes = Math.floor(seconds / 60)
  const rest = Math.round(seconds % 60)
  return rest ? `${minutes} 分 ${rest} 秒` : `${minutes} 分钟`
}

export function AssistantReply(props: {
  text: string
  reasoning?: string
  steps?: string[]
  durationMs?: number
  live?: boolean
  activity?: TurnActivity | null
  open?: boolean
  onToggle?: (open: boolean) => void
}) {
  const stepList = () => (props.live ? props.activity?.steps ?? [] : props.steps ?? [])
  const hasDetails = () => Boolean(props.live || props.reasoning || stepList().length)
  return <>
    <div class="assistant-label"><img src="/design/orbit.svg" width="20" height="20" alt="" />数学助手</div>
    <Show when={hasDetails()} fallback={
      <Show when={props.durationMs}><p class="thinking-meta">工作 {formatDuration(props.durationMs!)}</p></Show>
    }>
      <details class="thinking-box" classList={{ 'is-live': Boolean(props.live) }}
        open={props.live ? props.open : undefined}
        onToggle={(event) => props.onToggle?.(event.currentTarget.open)}>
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
                <For each={stepList()}>{(step) => <li>{step}</li>}</For>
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
      <div class="md" ref={(el) => {
        const layout = () => el.querySelectorAll<HTMLElement>('.katex-display').forEach((math) => {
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
