import { writeClipboard } from '@solid-primitives/clipboard'
import { createWindowSize } from '@solid-primitives/resize-observer'
import { makePersisted } from '@solid-primitives/storage'
import { For, Show, createMemo, createSignal, onCleanup, type Signal } from 'solid-js'
import { Icon } from './Icon'
import { highlightObjects } from './board'
import type { ChatTurn, CommandResult, CommandRound } from './types'

const steps: Record<string, string> = {
  Polygon: '绘制多边形', Circle: '作出圆', Segment: '连接两点', Line: '作直线', Intersect: '求交点',
  Midpoint: '取中点', PerpendicularLine: '作垂线', SetLineStyle: '设置线型', SetColor: '设置颜色',
  SetLineThickness: '设置线宽', Distance: '测量距离', Angle: '测量角度', Area: '测量面积',
  Slider: '添加滑块', Solve: '解方程', Derivative: '求导', Integral: '积分', Point: '描点',
}

function describe(command: string) {
  const expression = command.replace(/^\w+\s*=\s*/, '')
  const action = expression.match(/^(\w+)\s*[(\[]/)?.[1]
  return action && steps[action] || (/^\(.*,/.test(expression) ? '标出点' : '计算或构造对象')
}

const statusLabel = { ok: '已执行', failed: '失败', skipped: '未执行' }

export function CommandLog(props: {
  label: string
  rounds: CommandRound[]
  messages: ChatTurn[]
  objectCount: number
  preview: boolean
}) {
  const viewport = createWindowSize()
  const [regularOpen, setRegularOpen] = makePersisted<boolean, Signal<boolean>>(createSignal(false), { name: 'aiggb.steps' })
  const [compactOpen, setCompactOpen] = createSignal(false)
  const compact = () => viewport.height <= 640
  const expanded = () => compact() ? compactOpen() : regularOpen()
  const [copied, setCopied] = createSignal<CommandResult>()
  const prompts = createMemo(() => props.messages.filter(message => message.role === 'user'))
  let copyTimer: number | undefined
  let highlighted: CommandResult | undefined
  onCleanup(() => window.clearTimeout(copyTimer))

  async function copy(item: CommandResult) {
    await writeClipboard(item.command)
    setCopied(item)
    window.clearTimeout(copyTimer)
    copyTimer = window.setTimeout(() => setCopied(undefined), 1200)
  }

  function row(item: CommandResult, round: CommandRound) {
    function preview() {
      if (!props.preview || round.archived || item.status !== 'ok') return
      highlighted = item
      highlightObjects(item.labels ?? [], item.command)
    }
    function clear() {
      if (highlighted !== item) return
      highlighted = undefined
      highlightObjects([])
    }
    onCleanup(clear)
    return (
      <li class={item.status} onClick={event => {
        if (window.matchMedia('(hover: none)').matches) event.currentTarget.querySelector('button')?.focus()
      }} onMouseEnter={preview} onMouseLeave={clear} onFocusIn={preview} onFocusOut={clear}>
        <div>
          <div><strong>{describe(item.command)}</strong><code>{item.command}</code></div>
          <span class="row-end">
            <span>{statusLabel[item.status]}</span>
            <button type="button" class="btn ghost copy" onClick={() => void copy(item)}>
              {copied() === item ? '已复制' : '复制'}
            </button>
          </span>
        </div>
        <Show when={item.value}><p class="value">{item.value}</p></Show>
        <Show when={item.error}><p>{item.error}</p></Show>
      </li>
    )
  }

  return (
    <div class="log">
      <button class="log-head" type="button" aria-expanded={expanded() && props.rounds.length > 0}
        disabled={!props.rounds.length} onClick={() => compact() ? setCompactOpen(!compactOpen()) : setRegularOpen(!regularOpen())}>
        <Icon name="commands" />{props.label === '算式' ? '计算步骤' : '作图步骤'}
        <span>{props.objectCount} 个对象</span>
        <Show when={props.rounds.length}><Icon name="caret-down" /></Show>
      </button>
      <Show when={expanded() && props.rounds.length}>
        <div class="log-rounds">
          <For each={props.rounds}>{(round, index) => (
            <details open={index() === 0}>
              <summary>
                <strong>{round.turn ? `第 ${round.turn} 轮` : '历史记录'}</strong>
                <span>{prompts()[round.turn - 1]?.content}</span>
                <Show when={round.archived}><small>已清空画板</small></Show>
                <Show when={round.batches.length > 1}><small>{round.batches.length} 次执行</small></Show>
              </summary>
              <For each={round.batches}>{(batch, attempt) => (
                <>
                  <Show when={round.batches.length > 1}><p class="meta">第 {attempt() + 1} 次执行</p></Show>
                  <ol><For each={batch}>{item => row(item, round)}</For></ol>
                </>
              )}</For>
            </details>
          )}</For>
        </div>
      </Show>
    </div>
  )
}
