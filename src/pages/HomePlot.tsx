import { createEffect, createMemo, For, Match, onMount, Show, Switch } from 'solid-js'
import { drawTorus, torusAngle, torusPoint } from './torus'

const rad = Math.PI / 180
const circlePoint = (degrees: number, radius = 198) =>
  [355 + radius * Math.cos(degrees * rad), 253 - radius * Math.sin(degrees * rad)]
const curve = (steps: number, point: (t: number) => number[]) =>
  Array.from({ length: steps + 1 }, (_, i) => point(i / steps).map(v => v.toFixed(2)).join(',')).join(' ')

function normalPercent(z: number) {
  const x = Math.abs(z) / Math.SQRT2
  const t = 1 / (1 + 0.3275911 * x)
  const erf = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x)
  return (50 * (1 + Math.sign(z) * erf)).toFixed(2) + '%'
}

const densityPoint = (z: number) => [360 + z * 76, 390 - 304 * Math.exp(-z * z / 2)]
const crossings = (b: number) => b < 0 ? 0 : b === 0 ? 1 : 2

export const examples = [
  {
    mode: '3d', title: '圆的旋转曲面', label: '旋转角度', min: 0, max: 360, step: 1, initial: 300,
    format: (k: number) => k + '°',
    prompt: (k: number) => `在 xOz 平面，圆心 (2.4, 0, 0)，半径 1。绕 z 轴转 ${k}°，会扫出什么曲面？`,
    describe: (k: number) => k === 360 ? '圆绕轴旋转一周，扫出圆环面。' : `圆绕 z 轴旋转了 ${k} 度。`,
    handle: (k: number) => torusPoint(k, 0, 0),
    move: torusAngle,
  },
  {
    mode: 'geometry', title: '圆中的直角', label: '圆心角', min: 15, max: 165, step: 1, initial: 58,
    format: (k: number) => k + '°',
    prompt: (k: number) => `以 AB 为直径作圆 O，在上半圆取点 P，使 ∠BOP = ${k}°。移动 P，∠APB 会变吗？`,
    describe: (k: number) => `∠BOP 为 ${k} 度，∠APB 为 90 度。AP 与半径之比 ${(2 * Math.cos(k * rad / 2)).toFixed(2)}，BP 与半径之比 ${(2 * Math.sin(k * rad / 2)).toFixed(2)}。`,
    handle: circlePoint,
    move: (x: number, y: number) => Math.atan2(Math.max(0, 253 - y), x - 355) / rad,
  },
  {
    mode: 'graphing', title: '直线与抛物线', label: '截距 b', min: -1, max: 5, step: 0.1, initial: 2.5,
    format: (k: number) => k.toFixed(1),
    prompt: (k: number) => `画出 y = x² 和直线 y = ${k}，标出交点。上下平移直线，交点个数怎样变化？`,
    describe: (k: number) => `直线 y = ${k} 与抛物线 y = x² 有 ${crossings(k)} 个交点。`,
    handle: (k: number) => [585, 377 - k * 60],
    move: (_: number, y: number) => (377 - y) / 60,
  },
  {
    mode: 'probability', title: '正态分布的面积', label: '临界值 z', min: -3, max: 3, step: 0.01, initial: 1.96,
    format: (k: number) => k.toFixed(2),
    prompt: (k: number) => `已知 Z 服从标准正态分布，求 P(Z ≤ ${k.toFixed(2)})，用阴影标出对应的面积。`,
    describe: (k: number) => `标准正态随机变量不超过 ${k} 的概率为 ${normalPercent(k)}。`,
    handle: densityPoint,
    move: (x: number) => (x - 360) / 76,
  },
] as const
export type Example = typeof examples[number]

function Torus(props: { value: number; dark: boolean; point: number[] }) {
  let canvas!: HTMLCanvasElement
  createEffect(() => drawTorus(canvas, props.value, props.dark))
  const rim = (angle: number) => curve(110, t => torusPoint(angle, t * Math.PI * 2))
  const orbit = curve(144, t => torusPoint(t * 360, 0, 0))
  const edge = createMemo(() => torusPoint(props.value, 0.95))
  const x = () => props.point[0]
  const y = () => props.point[1]
  return <>
    <canvas ref={canvas} width="1440" height="1040" />
    <svg viewBox="0 0 720 520" aria-hidden="true">
      <g fill="none" stroke="var(--rule-ink)" stroke-width="1.4" stroke-dasharray="5 6">
        <polyline points={orbit} />
        <path d="M441 484L358 254" />
        <line x1="358" y1="254" x2={x()} y2={y()} stroke="currentColor" />
      </g>
      <path d="M358 254L272 16m-1 11 1-11 7 8" stroke="currentColor" stroke-width="1.6" fill="none" />
      <circle cx="358" cy="254" r="3.5" fill="currentColor" />
      <text x="289" y="23">z</text><text x="345" y="276">O</text>
      <Show when={props.value > 0 && props.value < 355}>
        <polygon points={rim(0)} fill="var(--accent)" fill-opacity=".13" stroke="var(--accent)" stroke-width="1.7" stroke-dasharray="4 4" />
      </Show>
      <polygon points={rim(props.value)} fill="var(--cut)" stroke="var(--handle)" stroke-width="3.2" />
      <Show when={Math.abs(Math.cos((75 + props.value) * rad)) > 0.43}>
        <line x1={x()} y1={y()} x2={edge()[0]} y2={edge()[1]} stroke="currentColor" stroke-width="1.4" />
        <text x={(x() + edge()[0]) / 2 + 13} y={(y() + edge()[1]) / 2 + 6}>r</text>
      </Show>
      <Show when={props.value > 255 && props.value < 329}>
        <path d={`M${x() + 7} ${y() + 8}L548 405H667`} stroke="currentColor" stroke-dasharray="3 4" fill="none" />
        <text x="667" y="393" class="plot-note" text-anchor="end">拖动圆心</text>
      </Show>
    </svg>
  </>
}

function CirclePlot(props: { value: number; point: number[] }) {
  const guide = Array.from({ length: 31 }, (_, i) => `M157 253L${circlePoint(15 + 5 * i)} 553 253`).join('')
  const label = createMemo(() => circlePoint(props.value, 224))
  return <svg viewBox="0 0 720 520" aria-hidden="true" fill="none" stroke="var(--accent)">
    <path d="M157 253a198 198 0 0 0 396 0" stroke="var(--rule-ink)" stroke-dasharray="5 5" stroke-width="1.4" />
    <path d="M157 253a198 198 0 0 1 396 0" stroke-width="2.5" />
    <path d={guide} opacity=".2" />
    <path d={`M157 253L${props.point} 553 253Z`} stroke-width="3" fill="var(--accent)" fill-opacity=".1" />
    <path d={`M355 253L${props.point}`} stroke="var(--rule-ink)" stroke-width="1.5" stroke-dasharray="5 6" />
    <path transform={`translate(${props.point}) rotate(${-props.value / 2})`} d="M-21 0v21h21" stroke="var(--handle)" stroke-width="3" />
    <g fill="var(--accent)"><circle cx="157" cy="253" r="5" /><circle cx="553" cy="253" r="5" /><circle cx="355" cy="253" r="4" /></g>
    <text x="145" y="282">A</text><text x="565" y="282">B</text><text x="355" y="282">O</text>
    <text x={label()[0]} y={label()[1]}>P</text>
    <text x="355" y="378">∠APB = 90°</text><text class="plot-note" x="355" y="412">直径所对的圆周角</text>
  </svg>
}

function FunctionPlot(props: { value: number; y: number }) {
  return <svg viewBox="0 0 720 520" aria-hidden="true">
    <path d="M75 377H648m-10-4 10 4-10 4M354 465V42m-4 10 4-10 4 10" stroke="var(--rule-ink)" stroke-width="1.5" fill="none" />
    <text x="646" y="405">x</text><text x="335" y="52">y</text>
    <path d="M134 55Q354 699 574 55" stroke="var(--accent)" stroke-width="4" fill="none" />
    <path d={`M102 ${props.y}H585`} stroke="var(--handle)" stroke-width="3" />
    <Show when={props.value >= 0}>
      <For each={[-1, 1]}>{sign => <circle cx={354 + sign * 220 * Math.sqrt(props.value * 60 / 322)} cy={props.y} r="7" fill="var(--accent)" />}</For>
    </Show>
    <text x="136" y="43">y = x²</text><text x="645" y={props.y + 6}>y = b</text>
    <text x="503" y="466" class="plot-note">{crossings(props.value)} 个交点</text>
  </svg>
}

function DistributionPlot(props: { value: number; point: number[] }) {
  const line = curve(220, t => densityPoint(t * 8 - 4))
  return <svg viewBox="0 0 720 520" aria-hidden="true">
    <defs><pattern id="normal-hatch" patternUnits="userSpaceOnUse" width="5" height="5">
      <rect width="5" height="5" fill="var(--accent)" opacity=".16" /><path d="M1 0V5" stroke="var(--accent)" opacity=".72" />
    </pattern></defs>
    <polygon points={`56,390 ${curve(128, t => densityPoint(t * (props.value + 4) - 4))} ${props.point[0]},390`} fill="url(#normal-hatch)" />
    <path d="M55 390H664m-10-4 10 4-10 4" stroke="var(--rule-ink)" stroke-width="1.5" fill="none" />
    <polyline points={line} stroke="var(--accent)" stroke-width="4" fill="none" />
    <line x1={props.point[0]} x2={props.point[0]} y1={props.point[1]} y2="390" stroke="var(--handle)" stroke-width="3" />
    <For each={[-3, -2, -1, 0, 1, 2, 3]}>{n => <text x={360 + n * 76} y="424" class="plot-note">{n}</text>}</For>
    <text x="360" y="480">P(Z ≤ {props.value.toFixed(2)}) = {normalPercent(props.value)}</text>
  </svg>
}

export function HomePlot(props: { example: Example; value: number; dark: boolean; onDrag: (value: number) => void }) {
  let scene!: HTMLDivElement
  const point = createMemo(() => props.example.handle(props.value))
  function move(event: PointerEvent & { currentTarget: HTMLDivElement }) {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
    const rect = scene.getBoundingClientRect()
    const x = (event.clientX - rect.left) * 720 / rect.width
    const y = (event.clientY - rect.top) * 520 / rect.height
    props.onDrag(props.example.move(x, y, props.value))
  }
  return <div ref={scene} class="home-scene" role="img" aria-label={props.example.describe(props.value)}>
    <svg viewBox="0 0 720 520" aria-hidden="true">
      <path stroke="var(--rule-ink)" d="M60 66h10m-5-5v10M650 66h10m-5-5v10M60 448h10m-5-5v10M650 448h10m-5-5v10" />
    </svg>
    <Switch>
      <Match when={props.example.mode === '3d'}><Torus value={props.value} dark={props.dark} point={point()} /></Match>
      <Match when={props.example.mode === 'geometry'}><CirclePlot value={props.value} point={point()} /></Match>
      <Match when={props.example.mode === 'graphing'}><FunctionPlot value={props.value} y={point()[1]} /></Match>
      <Match when={props.example.mode === 'probability'}><DistributionPlot value={props.value} point={point()} /></Match>
    </Switch>
    <div class="plot-grip" style={{ left: point()[0] / 7.2 + '%', top: point()[1] / 5.2 + '%' }}
      onPointerDown={e => {
        if (!e.isPrimary || e.button !== 0) return
        e.currentTarget.setPointerCapture(e.pointerId)
        props.onDrag(props.value)
      }} onPointerMove={move} />
  </div>
}

export function PreviewArt(props: { mode: Example['mode'] }) {
  if (props.mode === '3d') {
    let canvas!: HTMLCanvasElement
    onMount(() => drawTorus(canvas, 300, false, true))
    return <canvas class="home-art" ref={canvas} width="360" height="260" aria-hidden="true" />
  }
  return <svg class="home-art" viewBox="0 0 108 90" fill="none" aria-hidden="true">
    <Switch>
      <Match when={props.mode === 'geometry'}>
        <g stroke="#088d78">
          <circle cx="54" cy="45" r="35" stroke-width="1.6" />
          <path opacity=".36" stroke-width=".7" d={Array.from({ length: 20 }, (_, i) => `M19 45L${54 + 35 * Math.cos(i * Math.PI / 21)} ${45 - 35 * Math.sin(i * Math.PI / 21)} 89 45`).join('')} />
          <path d="M19 45L69 13 89 45Z" stroke-width="2" fill="#088d7818" />
        </g>
        <circle cx="69" cy="13" r="3.6" fill="var(--handle)" />
      </Match>
      <Match when={props.mode === 'graphing'}>
        <g stroke="#9555df">
          <For each={Array.from({ length: 13 }, (_, i) => i)}>{i =>
            <path d={`M${12 + i} 12Q54 130 ${96 - i} 12`} stroke-width={i === 6 ? 2 : 1} opacity={i === 6 ? 1 : 0.32} />
          }</For>
          <path d="M8 34H102" stroke-width="1.5" />
        </g>
        <g fill="var(--handle)"><circle cx="26" cy="34" r="3.4" /><circle cx="82" cy="34" r="3.4" /></g>
      </Match>
      <Match when={props.mode === 'probability'}>
        <path d={Array.from({ length: 25 }, (_, i) => `M${12 + 2.4 * i} 69v${-54 * Math.exp(-((i * 2.4 - 42) ** 2) / 392)}`).join('')} stroke="#dd701eaa" stroke-width="1.5" />
        <polyline points={curve(90, t => [8.5 + 91 * t, 69 - 54 * Math.exp(-((t * 6.5 - 3.25) ** 2) / 2)])} stroke="#dd701e" stroke-width="2.3" />
        <path d="M5 69H103" stroke="#dd701e" stroke-width="1.5" />
        <circle cx="69" cy="39" r="3" fill="var(--handle)" />
      </Match>
    </Switch>
  </svg>
}
