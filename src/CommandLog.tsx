import { createWindowSize } from '@solid-primitives/resize-observer'
import { makePersisted } from '@solid-primitives/storage'
import { For, Show, createMemo, createSignal, onCleanup, type Signal } from 'solid-js'
import { Icon } from './Icon'
import { highlightObjects } from './board'
import { copyToClipboard } from './clipboard'
import { modeDefinition } from './modes'
import type { CalculatorMode, ChatTurn, CommandResult, CommandRound } from './types'

const steps: Record<string, string> = {
  Polygon: '绘制多边形', Circle: '作出圆', Segment: '连接两点', Line: '作直线', Intersect: '求交点',
  Midpoint: '取中点', PerpendicularLine: '作垂线', PerpendicularBisector: '作中垂线', ParallelLine: '作平行线',
  Tangent: '作切线', SetLineStyle: '设置线型', SetColor: '设置颜色', SetLineThickness: '设置线宽',
  SetCaption: '设置标注', ShowLabel: '显示标签', StartAnimation: '控制动画', Distance: '测量距离',
  Angle: '测量角度', Area: '测量面积', Slider: '添加滑块', Solve: '解方程', Factor: '因式分解',
  Expand: '展开表达式', Simplify: '化简表达式', Derivative: '求导', Integral: '积分', Limit: '求极限',
  Point: '描点', Plane: '作平面', Sphere: '作球体', Pyramid: '作棱锥', Prism: '作棱柱',
  Cylinder: '作圆柱', Cone: '作圆锥', Locus: '作轨迹', Volume: '测量体积',
}

function describe(command: string, mode: CalculatorMode) {
  if (mode === 'probability') return '计算概率分布'
  if (mode === 'scientific') return '算式求值'
  const expression = command.replace(/^\w+\s*=\s*/, '')
  const action = expression.match(/^(\w+)\s*[(\[]/)?.[1]
  return action && steps[action] || (mode === 'cas' ? '符号计算' : /^\(.*,/.test(expression) ? '标出点' : '计算或构造对象')
}

const statusLabel = { ok: '已执行', failed: '失败', skipped: '未执行', rolledBack: '已撤销' }

export function CommandLog(props: {
  mode: CalculatorMode
  rounds: CommandRound[]
  messages: ChatTurn[]
  visibleCount: number
}) {
  const viewport = createWindowSize()
  const [regularOpen, setRegularOpen] = makePersisted<boolean, Signal<boolean>>(createSignal(false), { name: 'aiggb.steps' })
  const [compactOpen, setCompactOpen] = createSignal(false)
  const compact = () => viewport.height <= 640
  const expanded = () => compact() ? compactOpen() : regularOpen()
  const [copied, setCopied] = createSignal<CommandResult | CommandRound>()
  const prompts = createMemo(() => props.messages.filter(message => message.role === 'user'))
  const action = () => modeDefinition(props.mode).submitLabel
  let copyTimer: number | undefined
  let highlighted: CommandResult | undefined
  onCleanup(() => window.clearTimeout(copyTimer))

  async function copyText(text: string, token: CommandResult | CommandRound) {
    if (!await copyToClipboard(text)) return
    setCopied(token)
    window.clearTimeout(copyTimer)
    copyTimer = window.setTimeout(() => setCopied(undefined), 1400)
  }

  function row(item: CommandResult, round: CommandRound) {
    function preview() {
      if (!props.visibleCount || round.archived || item.status !== 'ok') return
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
          <div class="log-cmd-main">
            <strong>{describe(item.command, props.mode)}</strong>
            <code>{item.command}</code>
          </div>
          <span class="row-end">
            <span class="log-status" data-status={item.status}>{statusLabel[item.status]}</span>
            <button type="button" class="btn ghost copy" onClick={() => void copyText(item.command, item)}>
              <Icon name={copied() === item ? 'check' : 'copy'} />
              {copied() === item ? '已复制' : '复制'}
            </button>
          </span>
        </div>
        <Show when={item.value}><p class="value">{item.value}</p></Show>
        <Show when={item.error}><p class="log-error">{item.error}</p></Show>
      </li>
    )
  }

  return (
    <div class="log">
      <button class="log-head" type="button" aria-expanded={expanded() && props.rounds.length > 0}
        disabled={!props.rounds.length} onClick={() => compact() ? setCompactOpen(!compactOpen()) : setRegularOpen(!regularOpen())}>
        <Icon name="commands" />
        <strong>{action()}步骤</strong>
        <span class="log-count">{action() === '计算'
          ? `${props.rounds.flatMap(round => round.batches).flat().length} 条记录`
          : `${props.visibleCount} 个可见对象`}</span>
        <Show when={props.rounds.length}><Icon name="caret-down" /></Show>
      </button>
      <Show when={expanded() && props.rounds.length}>
        <div class="log-rounds">
          <For each={props.rounds}>{(round, index) => {
            const allCmds = () => round.batches.flat().filter(item => item.status === 'ok').map(item => item.command).join('\n')
            return (
              <details open={index() === 0}>
                <summary>
                  <strong>{round.turn ? `第 ${round.turn} 轮` : '历史记录'}</strong>
                  <span>{prompts()[round.turn - 1]?.content}</span>
                  <Show when={round.archived}><small>已清空画板</small></Show>
                  <Show when={round.batches.length > 1}><small>{round.batches.length} 次执行</small></Show>
                  <Show when={allCmds()}>
                    <button
                      type="button"
                      class="log-copy-all"
                      title="复制本轮全部成功命令"
                      onClick={(event) => {
                        event.preventDefault()
                        event.stopPropagation()
                        void copyText(allCmds(), round)
                      }}
                    >
                      <Icon name={copied() === round ? 'check' : 'copy'} />
                      {copied() === round ? '已复制' : '复制全部'}
                    </button>
                  </Show>
                </summary>
                <For each={round.batches}>{(batch, attempt) => (
                  <>
                    <Show when={round.batches.length > 1}><p class="meta">第 {attempt() + 1} 次执行</p></Show>
                    <ol><For each={batch}>{item => row(item, round)}</For></ol>
                  </>
                )}</For>
              </details>
            )
          }}</For>
        </div>
      </Show>
    </div>
  )
}
