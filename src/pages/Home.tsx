import { A, Navigate, useNavigate, useSearchParams } from '@solidjs/router'
import './home.css'
import { For, Show, createMemo, createSignal } from 'solid-js'
import { AccountBar } from '../AccountBar'
import { Icon } from '../Icon'
import { LiquidTitle } from './LiquidTitle'
import { draftWorkspacePath, workspacePath } from '../api'
import { isCalculatorMode, modeDefinition, modeList } from '../modes'
import { loggedIn } from '../pb'
import type { CalculatorMode } from '../types'

function erf(x: number) {
  const sign = x >= 0 ? 1 : -1
  const a = Math.abs(x)
  const t = 1 / (1 + 0.3275911 * a)
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a)
  return sign * y
}

function normalCdf(z: number) {
  return 0.5 * (1 + erf(z / Math.SQRT2))
}

function CircleExample() {
  let initialTried = false
  try { initialTried = localStorage.getItem('aiggb.angle-tried') === '1' } catch { /* Storage unavailable. */ }
  const [tried, setTried] = createSignal(initialTried)
  const [angle, setAngle] = createSignal(54)
  const [dragging, setDragging] = createSignal(false)
  let svgRef!: SVGSVGElement
  const center = { x: 280, y: 168 }
  const radius = 122
  const ax = center.x - radius
  const bx = center.x + radius
  const radians = () => angle() * Math.PI / 180
  const onCircle = (r: number, t: number) => ({ x: center.x + r * Math.cos(t), y: center.y - r * Math.sin(t) })
  const point = createMemo(() => onCircle(radius, radians()))
  const sector = createMemo(() => onCircle(34, radians()))
  const angleLabel = createMemo(() => onCircle(50, radians() / 2))
  // Offset P away from the y-axis label when θ is near 90°.
  const pLabel = createMemo(() => {
    const p = point()
    const nearYAxis = Math.abs(angle() - 90) < 16
    return {
      x: nearYAxis ? p.x - 18 : p.x + Math.cos(radians()) * 16,
      y: nearYAxis ? p.y - 12 : p.y - Math.sin(radians()) * 16 - 2,
      anchor: nearYAxis ? 'end' as const : 'middle' as const,
    }
  })
  const lengths = createMemo(() => {
    const t = radians()
    const ap = 2 * Math.sin(t / 2)
    const bp = 2 * Math.cos(t / 2)
    return { ap: ap.toFixed(2), bp: bp.toFixed(2), inscribed: (angle() / 2).toFixed(1) }
  })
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

  function markTried() {
    if (!tried()) {
      setTried(true)
      try { localStorage.setItem('aiggb.angle-tried', '1') } catch { /* Optional hint persistence. */ }
    }
  }

  function updateFromPointer(event: PointerEvent) {
    const rect = svgRef.getBoundingClientRect()
    const x = (event.clientX - rect.left) / rect.width * 560
    const y = (event.clientY - rect.top) / rect.height * 322
    const deg = Math.atan2(center.y - y, x - center.x) * 180 / Math.PI
    const clamped = Math.round(Math.max(15, Math.min(165, deg)))
    setAngle(clamped)
    markTried()
  }

  return (
    <figure class="landing-preview-card" aria-labelledby="example-title">
      <figcaption>
        <div>
          <h2 id="example-title">直径所对的圆周角</h2>
          <p class="preview-sub">拖动圆周点 P 或下方滑块，验证泰勒斯定理</p>
        </div>
        <span class="landing-theorem">∠APB = 90°</span>
      </figcaption>
      <div class="preview-metrics" aria-live="polite">
        <div><span>圆心角 θ</span><strong>{angle()}°</strong></div>
        <div><span>圆周角 ∠BAP</span><strong>{lengths().inscribed}°</strong></div>
        <div><span>弦长 AP / R</span><strong>{lengths().ap}</strong></div>
        <div><span>弦长 BP / R</span><strong>{lengths().bp}</strong></div>
      </div>
      <svg
        ref={svgRef}
        viewBox="0 0 560 322"
        role="img"
        classList={{ 'is-dragging': dragging() }}
        aria-label="以 AB 为直径的圆。圆周点 P 与 A、B 构成直角三角形，直角在 P 点。"
        onPointerMove={event => { if (dragging()) updateFromPointer(event) }}
        onPointerUp={() => setDragging(false)}
        onPointerCancel={() => setDragging(false)}
      >
        <defs>
          <pattern id="landing-grid" x="280" y="168" width="24" height="24" patternUnits="userSpaceOnUse">
            <path class="landing-plot-grid" d="M24 0H0V24" fill="none" />
          </pattern>
        </defs>
        <rect width="560" height="322" fill="url(#landing-grid)" />
        <path class="landing-plot-axes" d="M28 168H529m-7-4 7 4-7 4M280 306V18m-4 7 4-7 4 7" />
        <path class="landing-plot-guide" d={`M${ax} ${center.y} A${radius} ${radius} 0 0 0 ${bx} ${center.y}`} />
        <polygon class="landing-plot-fill" points={`${ax},${center.y} ${point().x},${point().y} ${bx},${center.y}`} />
        <path class="landing-plot-arc" pathLength="1" d={`M${ax} ${center.y} A${radius} ${radius} 0 0 1 ${bx} ${center.y}`} />
        <path class="landing-plot-segments" pathLength="1" d={`M${ax} ${center.y} L${point().x} ${point().y} L${bx} ${center.y} Z`} />
        <path class="landing-plot-guide" d={`M${center.x} ${center.y} L${point().x} ${point().y}`} />
        <path class="landing-plot-angle" d={`M${center.x + 34} ${center.y} A34 34 0 0 0 ${sector().x} ${sector().y} ${rightAngle()}`} />
        <g class="landing-plot-labels">
          <text x="536" y="173">x</text>
          <text x="294" y="24">y</text>
          <text x={ax - 12} y={center.y + 22}>A</text>
          <text x={bx - 4} y={center.y + 22}>B</text>
          <text x={center.x - 8} y={center.y + 22}>O</text>
          <text x={angleLabel().x} y={angleLabel().y + 5} text-anchor="middle">θ</text>
          <text x={pLabel().x} y={pLabel().y} text-anchor={pLabel().anchor} class="landing-point-label">P</text>
        </g>
        <g class="landing-plot-points">
          <circle cx={ax} cy={center.y} r="4" />
          <circle cx={bx} cy={center.y} r="4" />
          <circle cx={center.x} cy={center.y} r="3" />
          <circle cx={point().x} cy={point().y} r="14" class="plot-handle-hit"
            onPointerDown={event => {
              event.currentTarget.setPointerCapture(event.pointerId)
              setDragging(true)
              updateFromPointer(event)
            }} />
          <circle cx={point().x} cy={point().y} r="9" fill="none" opacity=".45" class="plot-handle-ring" />
          <circle cx={point().x} cy={point().y} r="5" class="plot-handle-dot" />
        </g>
      </svg>
      <div class="landing-plot-controls">
        <label for="landing-angle">调整圆心角 ∠BOP</label>
        <span class="landing-angle-value" aria-hidden="true">θ = {angle()}°</span>
        <input aria-label="调整圆心角 ∠BOP" id="landing-angle" type="range" min="15" max="165" value={angle()}
          style={{ '--progress': (angle() - 15) / 150 * 100 + '%' }}
          aria-valuetext={`${angle()} 度`} onInput={(event) => {
            setAngle(event.currentTarget.valueAsNumber)
            markTried()
          }} />
        <small class="angle-hint" classList={{ tried: Boolean(tried()) }}>拖动点 P 或滑块试试</small>
      </div>
    </figure>
  )
}

function ParabolaExample() {
  const [a, setA] = createSignal(0.5)
  const [slope, setSlope] = createSignal(0.6)
  const mapX = (x: number) => 280 + x * 46
  const mapY = (y: number) => 238 - y * 36
  const curvePath = createMemo(() => {
    const pts: string[] = []
    for (let i = -50; i <= 50; i++) {
      const x = i * 0.1
      const y = a() * x * x
      pts.push(`${i === -50 ? 'M' : 'L'}${mapX(x).toFixed(1)} ${mapY(y).toFixed(1)}`)
    }
    return pts.join(' ')
  })
  const linePath = createMemo(() => `M${mapX(-5)} ${mapY(slope() * -5 + 1.5)} L${mapX(5)} ${mapY(slope() * 5 + 1.5)}`)
  const disc = createMemo(() => slope() * slope() + 6 * a())
  const roots = createMemo(() => {
    const d = disc()
    if (d < 0) return []
    const s = Math.sqrt(d)
    if (Math.abs(a()) < 0.01) return []
    const xs = [(slope() - s) / (2 * a()), (slope() + s) / (2 * a())]
    return xs.map((x) => ({ x, y: slope() * x + 1.5 })).filter((p) => Math.abs(p.x) <= 5.2 && p.y >= -1.8 && p.y <= 6.2)
  })
  return (
    <figure class="landing-preview-card" aria-labelledby="parabola-title">
      <figcaption>
        <div>
          <h2 id="parabola-title">二次函数与直线交点</h2>
          <p class="preview-sub">调节开口系数 a 与斜率 k，观察判别式 Δ 与实时交点</p>
        </div>
        <span class="landing-theorem">Δ = {disc().toFixed(2)}</span>
      </figcaption>
      <div class="preview-metrics" aria-live="polite">
        <div><span>曲线 f(x)</span><strong>{a().toFixed(1)}x²</strong></div>
        <div><span>直线 g(x)</span><strong>{slope().toFixed(1)}x + 1.5</strong></div>
        <div><span>实数交点</span><strong>{roots().length} 个</strong></div>
        <div><span>判别式 Δ</span><strong>{disc().toFixed(2)}</strong></div>
      </div>
      <svg viewBox="0 0 560 322" role="img" aria-label="抛物线与直线动态交点图">
        <defs>
          <pattern id="plot-grid-2" x="280" y="238" width="23" height="18" patternUnits="userSpaceOnUse">
            <path class="landing-plot-grid" d="M23 0H0V18" fill="none" />
          </pattern>
        </defs>
        <rect width="560" height="322" fill="url(#plot-grid-2)" />
        <path class="landing-plot-axes" d="M24 238H536m-7-4 7 4-7 4M280 306V18m-4 7 4-7 4 7" />
        <path d={curvePath()} class="landing-plot-segments" />
        <path d={linePath()} class="landing-plot-line-secondary" />
        <For each={roots()}>{(pt) => (
          <g class="landing-plot-points">
            <circle cx={mapX(pt.x)} cy={mapY(pt.y)} r="8" fill="none" opacity=".4" />
            <circle cx={mapX(pt.x)} cy={mapY(pt.y)} r="4.5" />
          </g>
        )}</For>
        <g class="landing-plot-labels">
          <text x="538" y="243">x</text>
          <text x="292" y="25">y</text>
        </g>
      </svg>
      <div class="landing-plot-controls dual">
        <div class="control-group">
          <label for="parabola-a">开口 a</label>
          <span class="landing-angle-value">{a().toFixed(1)}</span>
          <input id="parabola-a" type="range" min="0.2" max="1.2" step="0.1" value={a()}
            style={{ '--progress': (a() - 0.2) / 1.0 * 100 + '%' }}
            onInput={e => setA(e.currentTarget.valueAsNumber)} />
        </div>
        <div class="control-group">
          <label for="parabola-k">斜率 k</label>
          <span class="landing-angle-value">{slope().toFixed(1)}</span>
          <input id="parabola-k" type="range" min="-2.0" max="2.0" step="0.1" value={slope()}
            style={{ '--progress': (slope() + 2) / 4 * 100 + '%' }}
            onInput={e => setSlope(e.currentTarget.valueAsNumber)} />
        </div>
      </div>
    </figure>
  )
}

function NormalExample() {
  const [z, setZ] = createSignal(1.96)
  const prob = createMemo(() => normalCdf(z()))
  const mapX = (x: number) => 280 + x * 64
  const mapY = (y: number) => 268 - y * 510
  const pdf = (x: number) => Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI)
  const curve = createMemo(() => {
    const pts: string[] = []
    for (let i = -38; i <= 38; i++) {
      const x = i * 0.1
      pts.push(`${i === -38 ? 'M' : 'L'}${mapX(x).toFixed(1)} ${mapY(pdf(x)).toFixed(1)}`)
    }
    return pts.join(' ')
  })
  const shade = createMemo(() => {
    const upper = z()
    const pts: string[] = [`M${mapX(-3.8)} ${mapY(0)}`]
    for (let x = -3.8; x <= upper; x += 0.08) {
      pts.push(`L${mapX(x).toFixed(1)} ${mapY(pdf(x)).toFixed(1)}`)
    }
    pts.push(`L${mapX(upper).toFixed(1)} ${mapY(pdf(upper)).toFixed(1)} L${mapX(upper).toFixed(1)} ${mapY(0)} Z`)
    return pts.join(' ')
  })
  return (
    <figure class="landing-preview-card" aria-labelledby="normal-title">
      <figcaption>
        <div>
          <h2 id="normal-title">标准正态分布区间概率</h2>
          <p class="preview-sub">拖动临界值 z，实时联动左侧阴影面积与累积概率</p>
        </div>
        <span class="landing-theorem">P(Z ≤ {z().toFixed(2)}) = {(prob() * 100).toFixed(2)}%</span>
      </figcaption>
      <div class="preview-metrics" aria-live="polite">
        <div><span>临界值 z</span><strong>{z().toFixed(2)}</strong></div>
        <div><span>左尾概率</span><strong>{prob().toFixed(4)}</strong></div>
        <div><span>右尾概率</span><strong>{(1 - prob()).toFixed(4)}</strong></div>
        <div><span>密度 φ(z)</span><strong>{pdf(z()).toFixed(4)}</strong></div>
      </div>
      <svg viewBox="0 0 560 322" role="img" aria-label="标准正态分布密度曲线与左尾阴影面积">
        <defs>
          <pattern id="plot-grid-3" x="280" y="268" width="32" height="32" patternUnits="userSpaceOnUse">
            <path class="landing-plot-grid" d="M32 0H0V32" fill="none" />
          </pattern>
        </defs>
        <rect width="560" height="322" fill="url(#plot-grid-3)" />
        <path d={shade()} class="landing-plot-fill" />
        <path class="landing-plot-axes" d="M24 268H536m-7-4 7 4-7 4" />
        <path class="landing-plot-guide" d={`M${mapX(z())} 268V${mapY(pdf(z()))}`} />
        <path d={curve()} class="landing-plot-segments" />
        <g class="landing-plot-points">
          <circle cx={mapX(z())} cy={mapY(pdf(z()))} r="4.5" />
        </g>
        <g class="landing-plot-labels preview-axis-ticks">
          <For each={[-3, -2, -1, 0, 1, 2, 3]}>{(tick) => (
            <text x={mapX(tick)} y="290" text-anchor="middle">{tick}</text>
          )}</For>
          <text x={mapX(z())} y={Math.max(36, mapY(pdf(z())) - 14)} text-anchor="middle" class="landing-point-label">z={z().toFixed(2)}</text>
        </g>
      </svg>
      <div class="landing-plot-controls">
        <label for="normal-z">临界值 z</label>
        <span class="landing-angle-value">z = {z().toFixed(2)}</span>
        <input id="normal-z" type="range" min="-3" max="3" step="0.02" value={z()}
          style={{ '--progress': (z() + 3) / 6 * 100 + '%' }}
          onInput={e => setZ(e.currentTarget.valueAsNumber)} />
      </div>
    </figure>
  )
}

const previewTabs = [
  { id: 'geometry', label: '平面几何', icon: 'triangle' },
  { id: 'graphing', label: '函数绘图', icon: 'chart-line' },
  { id: 'probability', label: '概率分布', icon: 'chart-bell' },
] as const

const highlights = [
  { icon: 'layers', title: '6 大真实计算引擎', text: '内嵌官方 GeoGebra Geometry、3D、Classic、Scientific、Graphing 与 CAS。' },
  { icon: 'bolt', title: '多步自愈与纠错', text: '命令按序执行遇错即停，自动回传诊断原因并仅重试失败步骤。' },
  { icon: 'crosshair', title: '实测值回传防心算', text: '坐标、距离、角度与符号结果直接取自画板，推导与图形严格一致。' },
  { icon: 'file-text', title: '多图与 PDF 识题', text: '支持拖拽、粘贴多张题图、PDF 及 LaTeX/文本附件，追问不丢原题。' },
]

const workflow = [
  { icon: 'chat-plus', title: '描述或上传题目', text: '用中文写下几何关系、方程或分布需求，或直接拖入试卷截图与 PDF。' },
  { icon: 'sparkles', title: 'AI 驱动真实画板', text: '通过工具调用生成有序 GeoGebra 命令，即时渲染、测量并自动修正语法错误。' },
  { icon: 'share', title: '拖拽追问与分享', text: '手动拖动顶点继续提问，支持 PNG / SVG / PDF / JSON 导出与扫码只读分享。' },
]

function Landing() {
  const [selectedMode, setSelectedMode] = createSignal<CalculatorMode | ''>('')
  const [previewTab, setPreviewTab] = createSignal<'geometry' | 'graphing' | 'probability'>('geometry')
  const navigate = useNavigate()
  let question!: HTMLTextAreaElement

  const quickExamples = createMemo(() => {
    const def = modeDefinition(selectedMode() || 'geometry')
    return def.examples.slice(0, 3)
  })

  function remember(path: string, promptText = question.value) {
    sessionStorage.setItem('aiggb.landing-draft', JSON.stringify({
      path, mode: selectedMode() || 'geometry', prompt: promptText, createdAt: Date.now(),
    }))
  }

  function launch(promptOverride?: string) {
    const text = promptOverride ?? question.value
    const path = draftWorkspacePath(selectedMode() || 'geometry')
    remember(path, text)
    navigate(loggedIn() ? path : '/login?redirect=' + encodeURIComponent(path))
  }

  const moduleUrl = (mode: CalculatorMode | '') => `${loggedIn() ? '/dashboard' : '/try'}${mode ? `?mode=${mode}` : ''}`

  function handleTabKey(event: KeyboardEvent, index: number) {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return
    event.preventDefault()
    const next = previewTabs[(index + (event.key === 'ArrowRight' ? 1 : -1) + previewTabs.length) % previewTabs.length]
    setPreviewTab(next.id)
    document.getElementById(`preview-tab-${next.id}`)?.focus()
  }

  return (
    <div class="landing">
      <AccountBar home />

      <main id="main-content" tabIndex={-1}>
        <section class="landing-hero" aria-labelledby="home-title">
          <LiquidTitle />
          <p class="landing-lede">用中文描述数学问题，在真实 GeoGebra 画板中作图、计算、验证并分享每一步。</p>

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
                <For each={modeList}>{(mode) => <option value={mode.id}>{mode.fullLabel}</option>}</For>
              </select>
              <Show when={!loggedIn()}>
                <A href={moduleUrl(selectedMode())} onClick={() => remember(moduleUrl(selectedMode()))}>游客试用</A>
              </Show>
              <button type="button" class="btn" onClick={() => launch()}>
                {loggedIn() ? '开始探索' : '登录并探索'} <Icon name="arrow-right" />
              </button>
            </div>
          </div>

          <div class="landing-chips" aria-label="推荐示例">
            <For each={quickExamples()}>{(sample) => (
              <button type="button" class="landing-chip" onClick={() => {
                question.value = sample
                question.style.height = 'auto'
                question.style.height = question.scrollHeight + 'px'
                question.focus()
              }}>
                <Icon name="sparkles" />
                <span>{sample}</span>
              </button>
            )}</For>
          </div>
        </section>

        <section class="landing-highlights" aria-label="核心能力">
          <For each={highlights}>{(item) => (
            <div class="highlight-item">
              <span class="highlight-icon"><Icon name={item.icon} /></span>
              <div>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </div>
            </div>
          )}</For>
        </section>

        <section class="landing-modes" id="modules" aria-labelledby="landing-modes-title">
          <div class="section-head">
            <h2 id="landing-modes-title">数学工作区</h2>
            <p>六个独立保存、彼此协同的专业计算模块，点击即可开启画板</p>
          </div>
          <div class="module-grid">
            <For each={modeList}>{(mode) => (
              <A class="module-card" href={moduleUrl(mode.id)} onPointerMove={event => {
                const card = event.currentTarget
                card.style.setProperty('--light', event.clientX - card.getBoundingClientRect().left + 'px')
              }}>
                <span class="module-symbol" data-mode={mode.id}><Icon name={mode.icon} /></span>
                <div class="module-copy">
                  <h3>{mode.fullLabel}</h3>
                  <p>{mode.shortDesc}</p>
                  <span class="module-sample">示例：{mode.examples[0]}</span>
                </div>
                <Icon name="arrow-right" />
              </A>
            )}</For>
          </div>
        </section>

        <section class="landing-preview" id="example" aria-label="交互式数学演示">
          <div class="section-head">
            <h2>所见即所得的动态交互</h2>
            <p>无需启动外部插件，直接在此感受几何联动、曲线交点与分布面积变化</p>
          </div>
          <div class="preview-tablist" role="tablist" aria-label="演示类型">
            <For each={previewTabs}>{(tab, index) => (
              <button
                type="button"
                id={`preview-tab-${tab.id}`}
                role="tab"
                tabIndex={previewTab() === tab.id ? 0 : -1}
                aria-selected={previewTab() === tab.id}
                aria-controls={`preview-panel-${tab.id}`}
                onClick={() => setPreviewTab(tab.id)}
                onKeyDown={event => handleTabKey(event, index())}
              >
                <Icon name={tab.icon} />
                <span>{tab.label}</span>
              </button>
            )}</For>
          </div>
          <div id={`preview-panel-${previewTab()}`} role="tabpanel" aria-labelledby={`preview-tab-${previewTab()}`}>
            <Show when={previewTab() === 'geometry'}><CircleExample /></Show>
            <Show when={previewTab() === 'graphing'}><ParabolaExample /></Show>
            <Show when={previewTab() === 'probability'}><NormalExample /></Show>
          </div>
        </section>

        <section class="landing-workflow" aria-labelledby="workflow-title">
          <div class="section-head">
            <h2 id="workflow-title">三步完成一次数学探究</h2>
            <p>从灵感到可交互讲义，全程在一个工作台内完成</p>
          </div>
          <ol class="workflow-grid">
            <For each={workflow}>{(step) => (
              <li class="workflow-step">
                <span class="workflow-icon"><Icon name={step.icon} /></span>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </li>
            )}</For>
          </ol>
        </section>
      </main>

      <footer class="landing-footer">
        <div class="landing-footer-brand">
          <img src="/design/mark.svg" width="28" height="28" alt="" />
          <div>
            <strong>AI GeoGebra</strong>
            <small>自然语言驱动的交互式数学工坊</small>
          </div>
        </div>
        <div class="legal-links">
          <A href="/help">帮助与示例</A>
          <A href="/privacy">隐私政策</A>
          <A href="/terms">用户协议</A>
          <a href="https://github.com/Scudlen7/AIGeoGebra" target="_blank" rel="noopener noreferrer" class="footer-github">
            <Icon name="github" /> GitHub
          </a>
        </div>
      </footer>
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
