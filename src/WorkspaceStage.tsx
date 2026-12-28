import { Show } from 'solid-js'
import { fitBoard, getApi, setCoordinateSystem, setKeyboardOnFocus } from './board'
import { CommandLog } from './CommandLog'
import { Icon } from './Icon'
import { MenuButton } from './MenuButton'
import { modeDefinition } from './modes'
import type { AngleUnit, CalculatorMode, ChatTurn, CommandRound } from './types'

export function WorkspaceStage(props: {
  activeMode: CalculatorMode
  hasGraphics: boolean
  boardReady: boolean
  boardError: string
  workspaceReady: boolean
  running: boolean
  showAxes: boolean
  setShowAxes: (value: boolean) => void
  unit: AngleUnit
  onToggleUnit: () => void
  focused: boolean
  onToggleFocus: () => void
  focusButtonRef: (el: HTMLButtonElement) => void
  keyboard: boolean
  setKeyboard: (value: boolean) => void
  presentation: boolean
  setPresentation: (value: boolean) => void
  softCanvas: boolean
  setSoftCanvas: (value: boolean) => void
  invertCanvas: boolean
  setInvertCanvas: (value: boolean) => void
  onRequestClear: (scope: 'board' | 'session' | 'recover') => void
  onRetryBoard: () => void
  frameRef: (el: HTMLDivElement) => void
  hostRef: (el: HTMLDivElement) => void
  rounds: CommandRound[]
  messages: ChatTurn[]
  objectCount: number
}) {
  const current = () => modeDefinition(props.activeMode)

  function onBoardWheel(event: WheelEvent) {
    const canvas = event.target
    if (!(canvas instanceof HTMLCanvasElement) || !canvas.closest('.EuclidianPanel')) return
    if (event.defaultPrevented || !event.cancelable || !event.deltaY || event.shiftKey || event.metaKey || event.ctrlKey) return
    const handled = !canvas.dispatchEvent(new WheelEvent('wheel', {
      bubbles: true, cancelable: true, shiftKey: true, altKey: event.altKey,
      clientX: event.clientX, clientY: event.clientY, deltaY: event.deltaY, deltaMode: event.deltaMode,
    }))
    if (handled) event.preventDefault()
  }

  return (
    <section class="stage" classList={{ 'soft-canvas': props.softCanvas, 'invert-canvas': props.invertCanvas }} aria-labelledby="board-title">
      <div class="stage-tools">
        <h2 id="board-title" class="stage-label"><Icon name={current().icon} />GeoGebra 画板</h2>
        <Show when={props.activeMode === 'geometry'}>
          <button
            type="button"
            class="btn ghost"
            classList={{ active: props.showAxes }}
            aria-pressed={props.showAxes}
            aria-label={props.showAxes ? '隐藏坐标系' : '显示坐标系'}
            title={props.showAxes ? '隐藏坐标系' : '显示坐标系'}
            disabled={!props.boardReady}
            onClick={() => {
              const next = !props.showAxes
              props.setShowAxes(next)
              setCoordinateSystem(next)
            }}
          >
            <Icon name="axes" /><span>坐标系</span>
          </button>
        </Show>
        <Show when={props.activeMode === 'scientific'}>
          <button
            type="button"
            class="btn ghost"
            classList={{ active: props.unit === 'radian' }}
            aria-pressed={props.unit === 'radian'}
            disabled={props.running || !props.workspaceReady}
            onClick={props.onToggleUnit}
          >
            {props.unit === 'radian' ? '弧度制（rad）' : '角度制（°）'}
          </button>
        </Show>
        <Show when={props.hasGraphics}>
          <button type="button" class="btn ghost" aria-label="图形居中适配" title="图形居中适配"
            disabled={!props.boardReady} onClick={() => fitBoard()}>
            <Icon name="fit" /><span>适配</span>
          </button>
        </Show>
        <button type="button" class="btn ghost focus-board" ref={props.focusButtonRef} aria-pressed={props.focused}
          aria-label={props.focused ? '退出专注' : '专注画板'} title={props.focused ? '退出专注 (Esc)' : '专注画板'}
          onClick={props.onToggleFocus}>
          <Icon name={props.focused ? 'collapse' : 'expand'} /><span>{props.focused ? '退出专注' : '专注'}</span>
        </button>
        <MenuButton class="board-options" label="画板选项" trigger={<><Icon name="more" /><span class="small-only">选项</span></>}>
          <button type="button" disabled={!props.boardReady} aria-pressed={props.keyboard} onClick={() => {
            const next = !props.keyboard
            props.setKeyboard(next)
            setKeyboardOnFocus(next)
          }}>输入时显示软键盘</button>
          <button type="button" aria-pressed={props.presentation} onClick={() => props.setPresentation(!props.presentation)}>投屏大字号模式</button>
          <button type="button" class="night-option" aria-pressed={props.softCanvas} onClick={() => {
            const next = !props.softCanvas
            props.setSoftCanvas(next)
            if (next) props.setInvertCanvas(false)
          }}>夜间柔和画布</button>
          <button type="button" class="night-option" aria-pressed={props.invertCanvas} onClick={() => {
            const next = !props.invertCanvas
            props.setInvertCanvas(next)
            if (next) props.setSoftCanvas(false)
          }}>黑板反色护眼</button>
          <button type="button" disabled={props.running || !props.boardReady} onClick={() => props.onRequestClear('board')}>清空画板<small>仅清除图形对象，保留对话与步骤记录</small></button>
          <button type="button" class="board-clear" disabled={props.running || !props.boardReady} onClick={() => props.onRequestClear('session')}>重置会话<small>清空对话、草稿与画板图形，需二次确认</small></button>
        </MenuButton>
      </div>
      <div class="board-frame" ref={props.frameRef}>
        <div class="board-host" ref={props.hostRef} onWheel={onBoardWheel} onPointerDown={(event) => {
          const handle = (event.target as Element).closest('.gwt-SplitLayoutPanel-VDragger')
          handle?.closest('.portrait')?.classList.add('expanded-tools')
        }} />
        <Show when={current().ready && !props.boardReady}>
          <div class="board-state">
            <Show when={!props.boardError}><div class="skeleton" /><div class="skeleton short" /></Show>
            <p>{props.boardError || '正在加载画板…'}</p>
            <Show when={props.boardError}>
              <button class="btn ghost" type="button" onClick={props.onRetryBoard}>重新加载</button>
              <Show when={getApi()}>
                <button class="btn ghost" type="button" onClick={() => props.onRequestClear('recover')}>清空并重新开始</button>
              </Show>
            </Show>
          </div>
        </Show>
        <Show when={!current().ready}>
          <p class="board-state">这一模式的计算器将在后续步骤接入。几何画板里的作图会保留。</p>
        </Show>
      </div>
      <CommandLog label={current().logLabel} rounds={props.rounds} messages={props.messages}
        objectCount={props.objectCount} preview={props.hasGraphics && props.boardReady} />
    </section>
  )
}
