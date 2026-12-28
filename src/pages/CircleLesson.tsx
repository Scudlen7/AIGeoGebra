import { createMemo, createSignal, onCleanup, onMount } from 'solid-js'
import { Icon } from '../Icon'
import './circle-lesson.css'

const rad = Math.PI / 180
function point(angle: number, radius = 360) {
  return [radius * Math.cos(angle * rad), -radius * Math.sin(angle * rad)]
}

const ticks = Array.from({ length: 181 }, (_, t) =>
  `M${point(t, 369)}L${point(t, t % 10 === 0 ? 383 : t % 5 === 0 ? 378 : 373)}`
).join('')
const traces = Array.from({ length: 17 }, (_, i) => point(10 * (i + 1)))

export function CircleLesson(props: {
  angle: number
  onAngle: (angle: number) => void
  onClose: () => void
  onLaunch: (prompt: string) => string | undefined
}) {
  let lesson!: HTMLDialogElement
  let proof!: HTMLDialogElement
  let editor!: HTMLDialogElement
  let draft!: HTMLTextAreaElement
  let svg!: SVGSVGElement
  const start = props.angle
  const [playing, setPlaying] = createSignal(false)
  const [error, setError] = createSignal<string>()
  let frame = 0

  const shape = createMemo(() => {
    const p = point(props.angle)
    const a = props.angle / 2
    const b = 90 - a
    // Keep the angle markers separate as P approaches either endpoint.
    const ra = Math.min(76, 280 * Math.cos(a * rad))
    const rb = Math.min(76, 280 * Math.sin(a * rad))
    const [ax, ay] = point(a, ra)
    const [bx, by] = point(180 - b, rb)
    const [u, v] = point(180 + a, 36)
    const [s, t] = point(-b, 36)
    return {
      p, a, b,
      alpha: `M-360 0h${ra}A${ra} ${ra} 0 0 0 ${ax - 360} ${ay}Z`,
      beta: `M360 0h-${rb}A${rb} ${rb} 0 0 1 ${bx + 360} ${by}Z`,
      right: `M0 0L${u} ${v}l${s} ${t}L${s} ${t}Z`,
      label: `translate(${(u + s) * 1.65} ${(v + t) * 1.65 + 8})`,
    }
  })

  function pause() {
    cancelAnimationFrame(frame)
    setPlaying(false)
  }

  function toggle() {
    if (playing()) return pause()
    setPlaying(true)
    const offset = Math.acos((90 - props.angle) / 75)
    const time = performance.now()
    function animate(now: number) {
      const next = Math.round(90 - 75 * Math.cos(offset + (now - time) / 2200))
      if (next !== props.angle) props.onAngle(next)
      frame = requestAnimationFrame(animate)
    }
    frame = requestAnimationFrame(animate)
  }

  function change(angle: number) {
    pause()
    props.onAngle(Math.min(165, Math.max(15, angle)))
  }

  function drag(event: PointerEvent) {
    if (!svg.hasPointerCapture(event.pointerId)) return
    const matrix = svg.getScreenCTM()
    if (!matrix) return
    const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse())
    change(Math.round(Math.atan2(Math.max(0, -p.y), p.x) / rad))
  }

  function startDrag(event: PointerEvent) {
    if (!event.isPrimary || event.button !== 0) return
    pause()
    svg.setPointerCapture(event.pointerId)
    if (event.target === event.currentTarget) drag(event)
  }

  function keydown(event: KeyboardEvent) {
    const values: Record<string, number> = {
      ArrowLeft: props.angle + 2, ArrowUp: props.angle + 2, ArrowRight: props.angle - 2, ArrowDown: props.angle - 2,
      Home: 15, End: 165,
    }
    if (!Object.hasOwn(values, event.key)) return
    event.preventDefault()
    change(values[event.key])
  }

  function launch(event: SubmitEvent) {
    event.preventDefault()
    const prompt = draft.value.trim()
    if (!prompt) {
      draft.setCustomValidity('请填写一道题目')
      draft.reportValidity()
      return
    }
    setError(props.onLaunch(prompt))
  }

  onMount(() => lesson.showModal())
  onCleanup(() => {
    cancelAnimationFrame(frame)
    editor.close()
    proof.close()
    lesson.close()
  })

  return (
    <dialog class="circle-lesson" ref={lesson} aria-labelledby="lesson-question" onClose={() => { if (lesson.isConnected) props.onClose() }}>
      <header>
        <div class="lesson-brand"><img src="/design/orbit.svg" alt="" />AI GeoGebra</div>
        <nav aria-label="课堂演示">
          <a href="/help">帮助</a>
          <button class="lesson-exit" type="button" autofocus onClick={() => lesson.close()}>退出演示</button>
        </nav>
      </header>
      <div class="lesson-content">
        <section class="lesson-heading">
          <h2 id="lesson-question">点 <i>P</i> 在移动，<span>哪个角始终不变？</span></h2>
          <p>拖动圆弧上的橙色点 <i>P</i>，观察三角形的三个内角。</p>
        </section>
        <figure aria-label="以 AB 为直径的圆与圆周上的动点 P">
          <div class="lesson-instrument">
            <svg ref={svg} class="lesson-plot" viewBox="-432 -445 864 563" role="group" aria-label="半圆上的三角形 APB" onPointerMove={drag}>
              <defs>
                <linearGradient id="lesson-chordShade" x1="0" x2="0" y1="0" y2="1">
                  <stop stop-color="#93ffdb" stop-opacity=".28" />
                  <stop offset="1" stop-color="#3ce2b9" stop-opacity=".045" />
                </linearGradient>
                <linearGradient id="lesson-lower" x1="0" x2="0" y1="0" y2="1">
                  <stop stop-color="#a3e6d3" stop-opacity=".55" />
                  <stop offset=".43" stop-color="#a3e6d3" stop-opacity="0" />
                </linearGradient>
                <linearGradient id="lesson-fineLine">
                  <stop stop-color="#9abbb1" stop-opacity="0" />
                  <stop offset=".4" stop-color="#b0e4d8" stop-opacity=".7" />
                  <stop offset=".6" stop-color="#b0e4d8" stop-opacity=".7" />
                  <stop offset="1" stop-color="#9abbb1" stop-opacity="0" />
                </linearGradient>
                <radialGradient id="lesson-glow">
                  <stop stop-color="#ffa565" stop-opacity=".48" />
                  <stop offset="1" stop-color="#ffa565" stop-opacity="0" />
                </radialGradient>
              </defs>
              <path d="M-360 0A360 360 0 0 0 360 0" stroke="url(#lesson-lower)" />
              <path d="M-550 0H550" stroke="url(#lesson-fineLine)" />
              <path d="M0-390V96" stroke="#86bba9" opacity=".32" stroke-dasharray="3 8" />
              <path d={ticks} stroke="#bce3d9" opacity=".6" />
              <path d="M-360 0A360 360 0 0 1 360 0" stroke="#b1e3d6" stroke-width="1.7" />
              <g stroke="#8be7ca" stroke-width="1.1">
                {traces.map(([x, y]) => <>
                  <path d={`M-360 0L${x} ${y} 360 0`} opacity=".22" />
                  <circle cx={x} cy={y} r="2.6" fill="#9ce4cb" />
                </>)}
              </g>
              <polygon class="lesson-triangle" points={`-360,0 ${shape().p} 360,0`} fill="url(#lesson-chordShade)" stroke="#9ff4d8" stroke-width="3" />
              <g stroke="#aff6dd" stroke-width="1.55" fill="#83ffcf" fill-opacity=".18">
                <path d={shape().alpha} />
                <path d={shape().beta} />
                <path transform={`translate(${shape().p})`} d={shape().right} />
              </g>
              <g fill="#dcfff4" stroke="#0a332e" stroke-width="2">
                <circle cx="-360" r="6" /><circle cx="360" r="6" /><circle r="5" />
              </g>
              <g class="lesson-letters" stroke="none" fill="#d7f4eb" text-anchor="middle">
                <text x="-389" y="11">A</text>
                <text x="389" y="11">B</text>
                <text y="39" class="lesson-center">O</text>
                <text transform={`translate(${point(props.angle, 419)})`} fill="#ffb47b">P</text>
              </g>
              <path class="lesson-arc" d="M-360 0A360 360 0 0 1 360 0" stroke="transparent" stroke-width="46" onPointerDown={startDrag} />
              <g transform={`translate(${shape().p})`}>
                <text class="lesson-square" transform={shape().label} stroke="none" text-anchor="middle" fill="#eafff6">90°</text>
                <g class="lesson-knob" tabIndex={0} role="slider" aria-label="移动点 P，调整圆心角 BOP"
                  aria-valuemin={15} aria-valuemax={165} aria-valuenow={props.angle}
                  aria-valuetext={`圆心角 ${props.angle} 度，角 PAB 为 ${shape().a} 度，角 APB 为 90 度，角 PBA 为 ${shape().b} 度`}
                  onPointerDown={startDrag} onKeyDown={keydown}>
                  <circle r="48" stroke="none" fill="url(#lesson-glow)" />
                  <circle class="lesson-ring" r="19" fill="#ffab66" fill-opacity=".12" stroke="#ffb578" stroke-width="1.2" />
                  <circle class="lesson-dot" r="10" fill="#ff9851" stroke="#ffdbb0" stroke-width="2.5" />
                  <circle class="lesson-hit" r="27" fill="transparent" stroke="none" />
                </g>
              </g>
            </svg>
            <div class="lesson-angles">
              <div><span>∠<i>PAB</i></span><output aria-live="off">{shape().a}°</output></div>
              <div><span>∠<i>APB</i></span><output aria-live="off">90°</output></div>
              <div><span>∠<i>PBA</i></span><output aria-live="off">{shape().b}°</output></div>
            </div>
          </div>
        </figure>
        <section class="lesson-controls" aria-label="探索与作图">
          <div class="lesson-tools">
            <button type="button" onClick={toggle}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d={playing() ? 'M7 4V20M17 4V20' : 'M6 4 20 12 6 20Z'} /></svg>
              {playing() ? '暂停演示' : '自动演示'}
            </button>
            <button class="lesson-reset" type="button" aria-label="还原图形" title="还原图形" onClick={() => change(start)}>
              <Icon name="refresh" />
            </button>
          </div>
          <div class="lesson-actions">
            <button type="button" onClick={() => { pause(); proof.showModal() }}><Icon name="book" />查看证明</button>
            <button class="lesson-primary" type="button" onClick={() => { pause(); editor.showModal() }}>带到画板<Icon name="arrow-right" /></button>
          </div>
          <button class="lesson-back" type="button" onClick={() => lesson.close()}><Icon name="arrow-left" />返回例题</button>
        </section>
      </div>
      <dialog ref={proof} aria-labelledby="lesson-theorem">
        <button type="button" class="lesson-close" aria-label="关闭" onClick={() => proof.close()}><Icon name="x" /></button>
        <h3 id="lesson-theorem">为什么总是直角？</h3>
        <svg class="lesson-proof" viewBox="-226 -198 452 236" aria-label="连接圆心 O 和 P，得到两个等腰三角形" role="img">
          <path d="M-160 0A160 160 0 0 1 160 0" stroke="#79a598" />
          <path d="M-160 0L80 -138.564 160 0Z" stroke="#a9edda" fill="#9ce9cc" fill-opacity=".08" />
          <path d="M0 0L80 -138.564" stroke="#ffb47b" stroke-dasharray="5 4" />
          <g fill="#d7f4eb" stroke="none" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-size="20">
            <text x="-178" y="6">A</text><text x="178" y="6">B</text><text y="23">O</text><text x="87" y="-151">P</text>
            <text x="-95" y="-10">α</text><text x="43" y="-100">α</text>
            <text x="132" y="-10" fill="#ffbd89">β</text><text x="80" y="-96" fill="#ffbd89">β</text>
          </g>
        </svg>
        <p>连接 <i>OP</i>。因为 <i>OA = OP = OB</i>，两个小三角形都是等腰三角形，底角分别相等。</p>
        <p>于是 <i>∠APB = α + β</i>，而三角形 <i>APB</i> 的内角和是 <i>2(α + β) = 180°</i>。</p>
        <p class="lesson-conclusion">所以 <i>∠APB = 90°</i>。这就是泰勒斯定理。</p>
      </dialog>
      <dialog ref={editor} aria-labelledby="lesson-edit">
        <button type="button" class="lesson-close" aria-label="关闭" onClick={() => editor.close()}><Icon name="x" /></button>
        <form onSubmit={launch}>
          <h3 id="lesson-edit"><label for="lesson-draft">把问题带到画板</label></h3>
          <textarea id="lesson-draft" ref={draft} required maxLength={2000} rows={5} autofocus
            onInput={() => draft.setCustomValidity('')}
            value="以 AB 为直径画圆 O，在上半圆上取一个可拖动的点 P，连接 AP 和 BP，标出三角形的三个内角。为什么 ∠APB 始终是直角？" />
          <p role={error() ? 'alert' : undefined}>{error() || '可先改题，进入画板后再发送。'}</p>
          <button class="lesson-primary" type="submit">打开画板<Icon name="arrow-right" /></button>
        </form>
      </dialog>
    </dialog>
  )
}
