import { A, Navigate, useNavigate, useSearchParams } from '@solidjs/router'
import { For, Show, createMemo, createSignal } from 'solid-js'
import { AccountBar } from '../AccountBar'
import { Icon } from '../Icon'
import { LiquidTitle } from './LiquidTitle'
import { draftWorkspacePath, workspacePath } from '../api'
import { isCalculatorMode, modeList } from '../modes'
import { loggedIn } from '../pb'
import type { CalculatorMode } from '../types'

const modeIntro = {
  geometry: { title: '平面几何', description: '构造点、线与圆，验证几何关系。' },
  '3d': { title: '空间几何', description: '旋转立体图形，观察点、线与面。' },
  probability: { title: '概率分布', description: '计算概率与分位数，观察分布区间。' },
  scientific: { title: '科学计算', description: '计算根式、对数和三角函数。' },
  graphing: { title: '函数绘图', description: '绘制函数图像，探索曲线交点。' },
  cas: { title: '符号计算（CAS）', description: '求解方程，化简、求导与积分。' },
}

function CircleExample() {
  const [tried, setTried] = createSignal(localStorage.getItem('aiggb.angle-tried') === '1')
  const [angle, setAngle] = createSignal(54)
  const center = { x: 280, y: 164 }
  const radius = 126
  const ax = center.x - radius
  const bx = center.x + radius
  const radians = () => angle() * Math.PI / 180
  const onCircle = (r: number, t: number) => ({ x: center.x + r * Math.cos(t), y: center.y - r * Math.sin(t) })
  const point = createMemo(() => onCircle(radius, radians()))
  const sector = createMemo(() => onCircle(33, radians()))
  const angleLabel = createMemo(() => onCircle(48, radians() / 2))
  const rightAngle = createMemo(() => {
    const { x, y } = point()
    const alongSide = (end: number) => {
      const length = Math.hypot(end - x, center.y - y)
      return { x: 12 * (end - x) / length, y: 12 * (center.y - y) / length }
    }
    const a = alongSide(ax)
    const b = alongSide(bx)
    return `M${x + a.x} ${y + a.y} L${x + a.x + b.x} ${y + a.y + b.y} L${x + b.x} ${y + b.y}`
  })

  return (
    <figure class="landing-preview" id="example" aria-labelledby="example-title">
      <figcaption>
        <h2 id="example-title">直径所对的圆周角</h2>
        <span class="landing-theorem">∠APB = 90°</span>
      </figcaption>
      <svg viewBox="0 0 560 322" role="img" aria-label="以 AB 为直径的圆。圆周点 P 与 A、B 构成直角三角形，直角在 P 点。">
        <defs>
          <pattern id="landing-grid" x="280" y="164" width="21" height="21" patternUnits="userSpaceOnUse">
            <path class="landing-plot-grid" d="M21 0H0V21" fill="none" />
          </pattern>
        </defs>
        <rect width="560" height="322" fill="url(#landing-grid)" />
        <path class="landing-plot-axes" d="M28 164H529m-7-4 7 4-7 4M280 305V20m-4 7 4-7 4 7" />
        <path class="landing-plot-guide" d={`M${ax} ${center.y} A${radius} ${radius} 0 0 0 ${bx} ${center.y}`} />
        <polygon class="landing-plot-fill" points={`${ax},${center.y} ${point().x},${point().y} ${bx},${center.y}`} />
        <path class="landing-plot-arc" pathLength="1" d={`M${ax} ${center.y} A${radius} ${radius} 0 0 1 ${bx} ${center.y}`} />
        <path class="landing-plot-segments" pathLength="1" d={`M${ax} ${center.y} L${point().x} ${point().y} L${bx} ${center.y} Z`} />
        <path class="landing-plot-guide" d={`M${center.x} ${center.y} L${point().x} ${point().y}`} />
        <path class="landing-plot-angle" d={`M${center.x + 33} ${center.y} A33 33 0 0 0 ${sector().x} ${sector().y} ${rightAngle()}`} />
        <g class="landing-plot-labels">
          <text x="536" y="169">x</text><text x="290" y="27">y</text>
          <text x={ax - 8} y={center.y + 22}>A</text><text x={bx - 7} y={center.y + 22}>B</text>
          <text x={center.x - 7} y={center.y + 22}>O</text>
          <text x={angleLabel().x} y={angleLabel().y + 5} text-anchor="middle">θ</text>
          <text x={point().x} y={point().y - 14} text-anchor="middle">P</text>
        </g>
        <g class="landing-plot-points">
          <circle cx={ax} cy={center.y} r="4" /><circle cx={bx} cy={center.y} r="4" />
          <circle cx={center.x} cy={center.y} r="3" />
          <circle cx={point().x} cy={point().y} r="9" fill="none" opacity=".5" />
          <circle cx={point().x} cy={point().y} r="5" />
        </g>
      </svg>
      <div class="landing-plot-controls">
        <label for="landing-angle">调整圆心角 ∠BOP</label>
        <span class="landing-angle-value" aria-hidden="true">θ = {angle()}°</span>
        <input aria-label="调整圆心角 ∠BOP" id="landing-angle" type="range" min="15" max="165" value={angle()}
          style={{ '--progress': (angle() - 15) / 150 * 100 + '%' }}
          aria-valuetext={`${angle()} 度`} onInput={(event) => {
            setAngle(event.currentTarget.valueAsNumber)
            if (!tried()) {
              setTried(true)
              localStorage.setItem('aiggb.angle-tried', '1')
            }
          }} />
        <small class="angle-hint" classList={{ tried: tried() }}>拖动 θ 试试</small>
      </div>
    </figure>
  )
}

function Landing() {
  const [selectedMode, setSelectedMode] = createSignal<CalculatorMode | ''>('')
  const navigate = useNavigate()
  let question!: HTMLTextAreaElement
  function remember(path: string) {
    sessionStorage.setItem('aiggb.landing-draft', JSON.stringify({
      path, mode: selectedMode() || 'geometry', prompt: question.value, createdAt: Date.now(),
    }))
  }
  function launch() {
    const path = draftWorkspacePath(selectedMode() || 'geometry')
    remember(path)
    navigate(loggedIn() ? path : '/login?redirect=' + encodeURIComponent(path))
  }
  const moduleUrl = (mode: CalculatorMode | '') => `${loggedIn() ? '/dashboard' : '/try'}${mode ? `?mode=${mode}` : ''}`
  return (
    <div class="landing">
      <AccountBar home />

      <main id="main-content" tabIndex={-1}>
        <section class="landing-hero" aria-labelledby="home-title">
          <LiquidTitle />
          <p class="landing-lede">用中文描述数学问题，在 GeoGebra 中作图、计算并验证结论。</p>
          <div class="landing-launch">
            <label for="landing-question" class="visually-hidden">今天想探索什么？</label>
            <textarea id="landing-question" ref={question} placeholder="今天想探索什么？例如，画出三角形 ABC 的外接圆"
              onInput={({ currentTarget }) => {
                currentTarget.style.height = 'auto'
                currentTarget.style.height = currentTarget.scrollHeight + 'px'
              }}
              onKeyDown={event => {
                if (event.key === 'Enter' && !event.isComposing && !event.shiftKey) {
                  event.preventDefault()
                  launch()
                }
              }} />
            <div class="landing-launch-controls">
              <select id="landing-mode" aria-label="选择数学模块" value={selectedMode()} onChange={(event) => {
                const mode = event.currentTarget.value
                if (mode === '' || isCalculatorMode(mode)) setSelectedMode(mode)
              }}>
                <option value="">默认数学模块</option>
                <For each={modeList}>{(mode) => <option value={mode.id}>{modeIntro[mode.id].title}</option>}</For>
              </select>
              <Show when={!loggedIn()}>
                <A href={moduleUrl(selectedMode())} onClick={() => remember(moduleUrl(selectedMode()))}>游客试用</A>
              </Show>
              <button type="button" class="btn" onClick={launch}>{loggedIn() ? '开始探索' : '登录并探索'} <Icon name="arrow-right" /></button>
            </div>
          </div>
        </section>

        <section class="landing-modes" id="modules" aria-labelledby="landing-modes-title">
          <h2 id="landing-modes-title">数学工作区</h2>
          <div class="module-grid">
            <For each={modeList}>{(mode) => (
              <A class="module-card" href={moduleUrl(mode.id)} onPointerMove={event => {
                const card = event.currentTarget
                card.style.setProperty('--light', event.clientX - card.getBoundingClientRect().left + 'px')
              }}>
                <span class="module-symbol" data-mode={mode.id}><Icon name={mode.icon} /></span>
                <div>
                  <h3>{modeIntro[mode.id].title}</h3>
                  <p>{modeIntro[mode.id].description}</p>
                </div>
                <Icon name="arrow-right" />
              </A>
            )}</For>
          </div>
        </section>
        <CircleExample />
      </main>
      <footer class="legal-links"><A href="/help">帮助与示例</A><A href="/privacy">隐私政策</A><A href="/terms">用户协议</A></footer>
    </div>
  )
}

export function Home() {
  const [params] = useSearchParams()
  return (
    <Show when={typeof params.session === 'string' && params.session} keyed fallback={<Landing />}>
      {(id) => <Navigate href={workspacePath(id)} />}
    </Show>
  )
}
