import { A } from '@solidjs/router'
import './pages/auth.css'
import { createMemo, createSignal, Show, type JSX } from 'solid-js'
import { Brand, ThemeButton } from './Brand'

// Corresponding points on two parallel circles generate a ruled hyperboloid.
function RuledSurface() {
  const [twist, setTwist] = createSignal(120)
  const mesh = createMemo(() => {
    const half = twist() * Math.PI / 360
    const point = (angle: number, height: number, turn = half) => {
      const x = Math.cos(angle - height * turn)
      const y = Math.sin(angle - height * turn)
      return [310 + 198 * x, 300 - 160 * height + 66 * y].map(v => +v.toFixed(2))
    }
    const ruling = (offset: number) => Array.from({ length: 49 }, (_, i) => {
      const angle = offset + Math.PI * i / 48
      return 'M' + point(angle, -1) + 'L' + point(angle, 1) + 'M' + point(angle, 1, -half) + 'L' + point(angle, -1, -half)
    }).join('')
    const sections = Array.from({ length: 23 }, (_, i) => {
      const h = (i - 11) / 12
      const r = Math.hypot(Math.cos(half), h * Math.sin(half))
      return `M${310 - 198 * r} ${300 - 160 * h}a${198 * r} ${66 * r} 0 1 0 ${396 * r} 0a${198 * r} ${66 * r} 0 1 0 ${-396 * r} 0`
    }).join('')
    return { front: ruling(0), back: ruling(Math.PI), sections, a: point(Math.PI / 2, -1), b: point(Math.PI / 2, 1) }
  })
  return <aside class="auth-showcase" aria-label="直线生成曲面">
    <figure>
      <svg viewBox="0 0 620 600" aria-hidden="true" fill="none">
        <path stroke="var(--rule-ink)" stroke-width="1.5" d="M53 65h14m-7-7v14M553 65h14m-7-7v14M53 535h14m-7-7v14M553 535h14m-7-7v14"/>
        <g transform="rotate(14 310 300)">
          <path d="M310 570V32m-6 13 6-13 6 13" stroke="currentColor" stroke-width="1.5" stroke-dasharray="5 5"/>
          <text x="324" y="38" transform="rotate(-14 324 38)">z</text>
          <g stroke="var(--accent)">
            <ellipse cx="310" cy="460" rx="198" ry="66" stroke-width="2" fill="var(--accent)" fill-opacity=".07" />
            <path d={mesh().back} stroke-width="1.15" opacity=".38" />
            <path d={mesh().sections} stroke-width=".85" opacity=".36" />
            <path d={mesh().front} stroke-width="1.5" />
            <ellipse cx="310" cy="140" rx="198" ry="66" stroke-width="2.3" fill="var(--accent)" fill-opacity=".08" />
          </g>
          <path d={'M' + mesh().a + 'L' + mesh().b} stroke="var(--handle)" stroke-width="4" />
          <g fill="var(--handle)" stroke="var(--panel)" stroke-width="3">
            <circle cx={mesh().a[0]} cy={mesh().a[1]} r="8" />
            <circle cx={mesh().b[0]} cy={mesh().b[1]} r="8" />
          </g>
          <text transform={'translate(' + mesh().a + ') rotate(-14)'} x="-26" y="27">A</text>
          <text transform={'translate(' + mesh().b + ') rotate(-14)'} x="16" y="10">B</text>
        </g>
      </svg>
      <figcaption>
        <h2>直线也能围成曲面吗？</h2>
        <label for="twist">扭转角度</label>
        <input type="range" id="twist" min="0" max="160" step="1" value={twist()} aria-valuetext={twist() + ' 度'}
          onInput={e => setTwist(e.currentTarget.valueAsNumber)} />
        <output for="twist">{twist()}°</output>
      </figcaption>
    </figure>
  </aside>
}

export function AuthLayout(props: {
  title: string
  description?: string
  alternate?: { href: string; label: string; prompt: string }
  children: JSX.Element
}) {
  return (
    <div class="auth-layout">
      <header class="auth-header">
        <Brand />
        <ThemeButton />
      </header>
      <main id="main-content" class="auth-card">
        <header class="auth-card-head">
          <h1 class="page-title">{props.title}</h1>
          <Show when={props.description}><p>{props.description}</p></Show>
        </header>
        {props.children}
        <Show when={props.alternate}>{link =>
          <p class="auth-alternate">{link().prompt} <A href={link().href}>{link().label}</A></p>
        }</Show>
      </main>
      <RuledSurface />
    </div>
  )
}
